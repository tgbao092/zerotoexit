import {
  ACTION_DEFINITIONS,
  computeGrowthCampaignForecast,
  getActionDiminishingMultiplier,
  getAvailableActions,
  getEffectiveGambleInfo,
  getProductSprintProfile,
  hasDiminishingReturns,
  pickQuarterlyWildcards,
} from './actions.js';
import {
  calculateRunwayMonths,
  computeCompetitorUsers,
  computeDepartmentPayroll,
  computeEffectiveCac,
  computeFundingDilution,
  computeMarketSaturation,
  CRITICAL_RUNWAY_WARNING_MONTHS,
  DEPARTMENT_CONFIG,
  FUNDING_ROUNDS,
  getRunwayWarningState,
  getTermSheetOffers,
  hasHardModeBurnScrutiny,
  INDUSTRIES,
  INITIAL_COMPETITORS_BY_INDUSTRY,
  INITIAL_EXECUTIVE_POOL,
  LOW_RUNWAY_WARNING_MONTHS,
  MACRO_CYCLE_CONFIG,
  MACRO_SHOCK_CONFIG,
  MARKET_REGIME_CONFIG,
  MAX_ENDLESS_QUARTERS,
  MAX_QUARTERS,
  MAX_VALUATION,
  MIN_BASE_BURN_RATE,
  MORALE_BURNOUT_STREAK_LIMIT,
  MORALE_CRITICAL_THRESHOLD,
  MORALE_WARNING_THRESHOLD,
  getMoraleWarningState,
  type MoraleWarningState,
  type RunwayWarningState,
} from './constants.js';

import {
  applyMultiplayerAuctionOutcome,
  buildAuctionEvent,
  computeAiAuctionBids,
  resolveAuctionChoice,
} from './auction.js';
import {
  computeActiveRivalPressure,
  computeBurnEscalation,
  computeCompoundRisk,
  computeScalingTrap,
  DIFFICULTY_CONFIG,
  evaluateEndgameExit,
  evaluateForcedAcquisitionExit,
  getIpoCriteria,
} from './difficulty.js';

import {
  computeIpoAccounting,
  IPO_DEFAULT_PRIMARY_PCT,
  IPO_UNDERWRITING_FEE_RATE,
  resolveIpoOffering,
} from './ipo.js';
import { computeExitWaterfall } from './waterfall.js';

export {
  applyMultiplayerAuctionOutcome,
  buildAuctionEvent,
  calculateRunwayMonths,
  computeAiAuctionBids,
  computeCompetitorUsers,
  computeEffectiveCac,
  computeIpoAccounting,
  IPO_DEFAULT_PRIMARY_PCT,
  IPO_UNDERWRITING_FEE_RATE,
  resolveIpoOffering,
  computeExitWaterfall,
  computeFundingDilution,
  computeGrowthCampaignForecast,
  computeMarketSaturation,
  CRITICAL_RUNWAY_WARNING_MONTHS,
  DIFFICULTY_CONFIG,
  evaluateForcedAcquisitionExit,
  getActionDiminishingMultiplier,
  getIpoCriteria,
  getMoraleWarningState,
  getProductSprintProfile,
  getRunwayWarningState,
  hasDiminishingReturns,
  hasHardModeBurnScrutiny,
  LOW_RUNWAY_WARNING_MONTHS,
  MORALE_BURNOUT_STREAK_LIMIT,
  MORALE_CRITICAL_THRESHOLD,
  MORALE_WARNING_THRESHOLD,
  resolveAuctionChoice,
  type MoraleWarningState,
  type RunwayWarningState,
};
import { buildConsequenceEvent, pickMarketEvent } from './events.js';
import { createSeededRng, generateRunSeed } from './rng.js';
import type {
  ActionId,
  Competitor,
  DepartmentHeadcount,
  DepartmentId,
  DifficultyLevel,
  EndgameReport,
  Executive,
  ExecutiveRole,
  ExitTier,
  FundingRoundRecord,
  GambleOutcome,
  GameMode,
  GameState,
  IndustryId,
  IpoAccountingSummary,
  IpoOfferingOptions,
  IpoStrategy,
  MacroCycle,
  MacroShockId,
  MarketNewsSnapshot,
  MarketRegimeId,
  MarketSentimentId,
  PendingConsequence,
  QuarterSnapshot,
  ReplayCommand,
  TermSheetType,
} from './types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getMacroCycleForQuarter(
  quarter: number,
  gameMode: GameMode,
): MacroCycle {
  if (gameMode !== 'endless') return 'normal';
  const order: MacroCycle[] = ['boom', 'normal', 'recession'];
  const idx = Math.floor((Math.max(1, quarter) - 1) / 8) % order.length;
  return order[idx];
}

export function getMarketRegimeForQuarter(quarter: number): MarketRegimeId {
  return quarter >= 8 ? 'efficiency_era' : 'growth_era';
}

export function computeQuarterlyRevenue(
  users: number,
  productScore: number,
  arpu: number,
  revenueBias = 1,
  macroMultiplier = 1,
): number {
  const qualityMultiplier = 0.5 + productScore / 100;
  return Math.max(
    0,
    Math.round(
      users * arpu * qualityMultiplier * revenueBias * macroMultiplier,
    ),
  );
}

export function computeMarketSentiment(
  items: Array<{ tag: string }>,
): MarketSentimentId {
  if (items.length === 0) return 'macro_caution';
  let tech = 0;
  let capital = 0;
  let macro = 0;
  for (const item of items) {
    if (item.tag === 'Công nghệ & AI') tech += 1;
    else if (item.tag === 'Thị trường vốn') capital += 1;
    else if (item.tag === 'Vĩ mô') macro += 1;
  }
  if (tech > 0 && tech >= capital && tech >= macro) return 'tech_wave';
  if (capital > 0 && capital >= macro) return 'capital_boom';
  return 'macro_caution';
}

export function createInitialExecutivePool(): Executive[] {
  return INITIAL_EXECUTIVE_POOL.map((exec) => ({ ...exec }));
}

export function normalizeGameState(state: GameState): GameState {
  const executives = Array.isArray(state.executives) ? state.executives : [];
  const hiredIds = new Set(executives.map((e) => e.id));
  const executivePool = Array.isArray(state.executivePool)
    ? state.executivePool
    : createInitialExecutivePool().filter((e) => !hiredIds.has(e.id));

  const quarterlyWildcardActions =
    Array.isArray(state.quarterlyWildcardActions) &&
    state.quarterlyWildcardActions.length > 0
      ? state.quarterlyWildcardActions
      : pickQuarterlyWildcards(state.industry);

  const seed =
    typeof state.seed === 'string' && state.seed.trim()
      ? state.seed.trim()
      : 'LEGACY-SEED';

  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const seedCompetitors =
    INITIAL_COMPETITORS_BY_INDUSTRY[industryConfig.id] ??
    INITIAL_COMPETITORS_BY_INDUSTRY.saas_ai;
  const competitors = (state.competitors ?? []).map((c, idx) => {
    if (c.personality) return c;
    const matched =
      seedCompetitors.find((sc) => sc.id === c.id) ?? seedCompetitors[idx];
    return {
      ...c,
      personality: matched?.personality ?? 'cautious',
    };
  });

  const rawDepts = state.departments as Partial<DepartmentHeadcount> | undefined;
  const departments: DepartmentHeadcount = {
    engineers:
      typeof rawDepts?.engineers === 'number' && Number.isFinite(rawDepts.engineers)
        ? Math.max(0, Math.round(rawDepts.engineers))
        : industryConfig.initialDepartments.engineers,
    sales:
      typeof rawDepts?.sales === 'number' && Number.isFinite(rawDepts.sales)
        ? Math.max(0, Math.round(rawDepts.sales))
        : industryConfig.initialDepartments.sales,
    ops:
      typeof rawDepts?.ops === 'number' && Number.isFinite(rawDepts.ops)
        ? Math.max(0, Math.round(rawDepts.ops))
        : industryConfig.initialDepartments.ops,
  };

  return {
    ...state,
    seed,
    seedToken:
      typeof state.seedToken === 'string' && state.seedToken.trim()
        ? state.seedToken.trim()
        : null,
    initialGameMode: state.initialGameMode ?? state.gameMode,
    difficulty: state.difficulty === 'hard' ? 'hard' : 'standard',
    marketRegime:
      state.marketRegime ?? getMarketRegimeForQuarter(state.quarter),
    activeMacroShock:
      state.activeMacroShock && state.activeMacroShock in MACRO_SHOCK_CONFIG
        ? state.activeMacroShock
        : null,
    macroShockQuartersLeft:
      typeof state.macroShockQuartersLeft === 'number' &&
      Number.isFinite(state.macroShockQuartersLeft)
        ? Math.max(0, Math.round(state.macroShockQuartersLeft))
        : 0,
    lastMacroShock:
      state.lastMacroShock && state.lastMacroShock in MACRO_SHOCK_CONFIG
        ? state.lastMacroShock
        : null,
    macroShocksTriggered:
      typeof state.macroShocksTriggered === 'number' &&
      Number.isFinite(state.macroShocksTriggered)
        ? Math.max(0, Math.round(state.macroShocksTriggered))
        : 0,
    techDebt:
      typeof state.techDebt === 'number' && Number.isFinite(state.techDebt)
        ? clamp(Math.round(state.techDebt), 0, 100)
        : 0,
    initialMarketSentiment:
      state.initialMarketSentiment ?? state.marketSentiment ?? null,
    challengeDate: state.challengeDate ?? null,
    rngStep:
      typeof state.rngStep === 'number' && Number.isFinite(state.rngStep)
        ? state.rngStep
        : Math.max(0, state.quarter * 10),
    replayLog: Array.isArray(state.replayLog) ? state.replayLog : [],
    hasMultiplayerInteraction: Boolean(state.hasMultiplayerInteraction),
    actionStreaks:
      state.actionStreaks &&
      typeof state.actionStreaks === 'object' &&
      !Array.isArray(state.actionStreaks)
        ? state.actionStreaks
        : {},
    departments,
    competitors,
    fundingRounds: Array.isArray(state.fundingRounds) ? state.fundingRounds : [],
    pendingTermSheet: state.pendingTermSheet ?? null,
    executives,
    executivePool,
    marketSentiment: state.marketSentiment ?? null,
    newsSnapshot: state.newsSnapshot ?? null,
    pendingConsequences: Array.isArray(state.pendingConsequences)
      ? state.pendingConsequences
      : [],
    quarterlyWildcardActions,
    predatoryPricingQuarters:
      typeof state.predatoryPricingQuarters === 'number'
        ? state.predatoryPricingQuarters
        : 0,
    lowMoraleQuarters:
      typeof state.lowMoraleQuarters === 'number' &&
      Number.isFinite(state.lowMoraleQuarters)
        ? Math.max(0, Math.round(state.lowMoraleQuarters))
        : 0,
    founderCash:
      typeof state.founderCash === 'number' && Number.isFinite(state.founderCash)
        ? Math.max(0, Math.round(state.founderCash))
        : 0,
    ipoAccounting: state.ipoAccounting ?? null,
  };
}

export function getRetainExecutiveCost(exec: Executive): {
  cashCost: number;
  equityCost: number;
} {
  return {
    cashCost: Math.round(exec.quarterlySalary * 0.5),
    equityCost: 0.5,
  };
}

function getValuationModifiers(
  executives: Executive[],
  marketSentiment: MarketSentimentId | null,
  industry: IndustryId,
): { cfoValuationBonus: number; sentimentValMult: number } {
  const activeCfo = executives.find((e) => e.role === 'CFO');
  const cfoValuationBonus = activeCfo ? activeCfo.power * 0.25 : 0;
  const sentimentValMult =
    marketSentiment === 'tech_wave'
      ? industry === 'saas_ai'
        ? 1.1
        : 1.08
      : 1;
  return { cfoValuationBonus, sentimentValMult };
}

export function computeCompanyValuation(
  quarterlyRevenue: number,
  initialRevenue: number,
  productScore: number,
  valuationMultiplierBonus = 0,
  macroValuationBonus = 0,
  cfoValuationBonus = 0,
  sentimentValuationMultiplier = 1,
): number {
  const baseline = Math.max(1, initialRevenue);
  const revenueGrowthMultiple = quarterlyRevenue / baseline;
  const annualizedRevenue = quarterlyRevenue * 4;
  const qualityBonus = productScore / 25;
  const growthBonus = Math.min(4.5, Math.max(0.8, revenueGrowthMultiple / 5.5));
  const totalMultiple = Math.max(
    1,
    (2.5 +
      qualityBonus +
      growthBonus +
      valuationMultiplierBonus +
      macroValuationBonus +
      cfoValuationBonus) *
      sentimentValuationMultiplier,
  );
  return clamp(Math.round(annualizedRevenue * totalMultiple), 0, MAX_VALUATION);
}

export function recalculateMarketShares(
  playerRevenue: number,
  competitors: Competitor[],
): Competitor[] {
  const activeRev = competitors
    .filter((c) => !c.isAcquired)
    .reduce((sum, c) => sum + Math.max(0, c.revenue), 0);
  const totalMarket = Math.max(1, playerRevenue + activeRev);

  return competitors.map((c) => ({
    ...c,
    marketShare: c.isAcquired
      ? 0
      : Number(((c.revenue / totalMarket) * 100).toFixed(1)),
  }));
}

export function getAcquisitionCost(competitor: Competitor): number {
  return Math.max(50_000, Math.round(competitor.valuation * 0.85));
}

export function generateStockTicker(companyName: string): string {
  const cleaned = companyName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length >= 4) return cleaned.slice(0, 4);
  if (cleaned.length >= 3) return cleaned;
  return (cleaned + 'ZTE').slice(0, 3);
}

export function isEligibleForIpo(state: GameState): boolean {
  if (state.hasIpoed || state.phase !== 'planning') return false;
  return getIpoCriteria(state).eligible;
}

export function createInitialState(
  industry: IndustryId = 'saas_ai',
  gameMode: GameMode = 'standard',
  options?: {
    seed?: string;
    seedToken?: string | null;
    marketSentiment?: MarketSentimentId | null;
    newsSnapshot?: MarketNewsSnapshot | null;
    challengeDate?: string | null;
    difficulty?: DifficultyLevel;
  },
): GameState {
  const config = INDUSTRIES[industry] ?? INDUSTRIES.saas_ai;
  const seed = options?.seed?.trim() || generateRunSeed();
  const difficulty: DifficultyLevel =
    options?.difficulty === 'hard' ? 'hard' : 'standard';
  const initialMarketSentiment =
    options?.newsSnapshot?.sentiment ?? options?.marketSentiment ?? null;
  const newsSnapshot = options?.newsSnapshot ?? null;
  const challengeDate = options?.challengeDate ?? null;
  const macroCycle = getMacroCycleForQuarter(1, gameMode);
  const macroCfg = MACRO_CYCLE_CONFIG[macroCycle];

  const initialRevenue = computeQuarterlyRevenue(
    config.initialUsers,
    config.initialProductScore,
    config.initialArpu,
    config.revenueBias,
    macroCfg.revenueMultiplier,
  );
  const initialDepartments: DepartmentHeadcount = {
    ...config.initialDepartments,
  };
  const initialBurn =
    Math.round(config.initialBaseBurnRate * config.burnBias) +
    computeDepartmentPayroll(initialDepartments);
  const initialValuation = computeCompanyValuation(
    initialRevenue,
    initialRevenue,
    config.initialProductScore,
    0,
    macroCfg.valuationBonus,
  );

  const seedCompetitors: Competitor[] = (
    INITIAL_COMPETITORS_BY_INDUSTRY[config.id] ??
    INITIAL_COMPETITORS_BY_INDUSTRY.saas_ai
  ).map((c) => ({
    ...c,
    marketShare: 0,
    isAcquired: false,
  }));
  const competitors = recalculateMarketShares(initialRevenue, seedCompetitors);

  const baselineSnapshot: QuarterSnapshot = {
    quarter: 0,
    cash: config.initialCash,
    revenue: initialRevenue,
    burnRate: initialBurn,
    netCashFlow: initialRevenue - initialBurn,
    valuation: initialValuation,
    productScore: config.initialProductScore,
    users: config.initialUsers,
    morale: config.initialMorale,
    equity: 100,
    actionsTaken: [],
    eventTitle: `Khởi tạo Startup (${config.name})`,
    eventChoiceLabel:
      gameMode === 'endless'
        ? 'Chế độ Vô tận (Endless)'
        : 'Chế độ Chuẩn (16 Quý)',
  };

  return {
    industry: config.id,
    gameMode,
    initialGameMode: gameMode,
    difficulty,
    macroCycle,
    marketRegime: getMarketRegimeForQuarter(1),
    activeMacroShock: null,
    macroShockQuartersLeft: 0,
    lastMacroShock: null,
    macroShocksTriggered: 0,
    seed,
    seedToken: options?.seedToken ?? null,
    initialMarketSentiment,
    challengeDate,
    rngStep: 0,
    replayLog: [],
    quarter: 1,
    maxQuarters: gameMode === 'endless' ? MAX_ENDLESS_QUARTERS : MAX_QUARTERS,
    phase: 'planning',
    cash: config.initialCash,
    revenue: initialRevenue,
    baseBurnRate: config.initialBaseBurnRate,
    lastQuarterBurn: initialBurn,
    valuation: initialValuation,
    valuationMultiplierBonus: 0,
    productScore: config.initialProductScore,
    techDebt: 0,
    users: config.initialUsers,
    arpu: config.initialArpu,
    morale: config.initialMorale,
    lowMoraleQuarters: 0,
    equity: 100,
    fundingRound: 0,
    fundingRounds: [],
    pendingTermSheet: null,
    departments: initialDepartments,
    competitors,
    executives: [],
    executivePool: createInitialExecutivePool(),
    marketSentiment: initialMarketSentiment,
    newsSnapshot,
    pendingConsequences: [],
    quarterlyWildcardActions: pickQuarterlyWildcards(
      config.id,
      3,
      createSeededRng(seed, 'init_wildcards'),
    ),
    predatoryPricingQuarters: 0,
    hasIpoed: false,
    ipoTicker: null,
    founderCash: 0,
    ipoAccounting: null,
    activeEvent: null,
    pendingActions: null,
    actionStreaks: {},
    seenEventIds: [],
    history: [baselineSnapshot],
    lastQuarterDelta: null,
    endgame: null,
  };
}

export function acquireCompetitor(
  rawState: GameState,
  competitorId: string,
): GameState {
  const state = normalizeGameState(rawState);
  if (state.phase !== 'planning') {
    throw new Error('Chỉ có thể thực hiện M&A trong giai đoạn lập kế hoạch.');
  }
  const target = state.competitors.find(
    (c) => c.id === competitorId && !c.isAcquired,
  );
  if (!target) {
    throw new Error('Không tìm thấy đối thủ hợp lệ để thâu tóm.');
  }
  const cost = getAcquisitionCost(target);
  if (state.cash < cost) {
    throw new Error('Không đủ tiền mặt để thâu tóm đối thủ này.');
  }

  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const macroCfg = MACRO_CYCLE_CONFIG[state.macroCycle];

  const newCash = state.cash - cost;
  const rivalUsers = Math.round(
    target.revenue / Math.max(40, state.arpu * (0.5 + target.productScore / 100)),
  );
  const addedUsers = Math.max(40, Math.round(rivalUsers * 0.75));
  const newUsers = Math.min(industryConfig.tam, state.users + addedUsers);
  const newArpu = Math.round(state.arpu * 1.08);
  const newBonus = clamp(
    Number((state.valuationMultiplierBonus + 0.5).toFixed(2)),
    -1,
    5,
  );

  const newRevenue = computeQuarterlyRevenue(
    newUsers,
    state.productScore,
    newArpu,
    industryConfig.revenueBias,
    macroCfg.revenueMultiplier,
  );
  const initialRevenue = state.history[0]?.revenue || newRevenue || 1;
  const { cfoValuationBonus, sentimentValMult } = getValuationModifiers(
    state.executives,
    state.marketSentiment,
    state.industry,
  );
  const newValuation = computeCompanyValuation(
    newRevenue,
    initialRevenue,
    state.productScore,
    newBonus,
    macroCfg.valuationBonus,
    cfoValuationBonus,
    sentimentValMult,
  );

  const updatedCompetitors = recalculateMarketShares(
    newRevenue,
    state.competitors.map((c) =>
      c.id === competitorId ? { ...c, isAcquired: true, revenue: 0 } : c,
    ),
  );

  return {
    ...state,
    cash: newCash,
    users: newUsers,
    arpu: newArpu,
    revenue: newRevenue,
    valuation: newValuation,
    valuationMultiplierBonus: newBonus,
    competitors: updatedCompetitors,
    replayLog: [
      ...state.replayLog,
      { type: 'acquire_competitor', competitorId },
    ],
  };
}

export function hireExecutive(state: GameState, executiveId: string): GameState {
  const normalized = normalizeGameState(state);
  if (normalized.phase !== 'planning') {
    throw new Error('Chỉ có thể tuyển dụng nhân sự C-Level trong giai đoạn lập kế hoạch.');
  }
  const candidate = normalized.executivePool.find((e) => e.id === executiveId);
  if (!candidate) {
    throw new Error('Không tìm thấy ứng viên C-Level hợp lệ.');
  }
  if (normalized.executives.some((e) => e.role === candidate.role)) {
    throw new Error(`Vị trí ${candidate.role} đã có người đảm nhiệm.`);
  }
  if (normalized.cash < candidate.signingBonus) {
    throw new Error('Không đủ tiền mặt để trả phí ký hợp đồng.');
  }

  return {
    ...normalized,
    cash: normalized.cash - candidate.signingBonus,
    executives: [...normalized.executives, { ...candidate }],
    executivePool: normalized.executivePool.filter((e) => e.id !== executiveId),
    replayLog: [
      ...normalized.replayLog,
      { type: 'hire_executive', executiveId },
    ],
  };
}

export function retainExecutive(
  state: GameState,
  executiveId: string,
): GameState {
  const normalized = normalizeGameState(state);
  if (normalized.phase !== 'planning') {
    throw new Error('Chỉ có thể thưởng ESOP giữ chân trong giai đoạn lập kế hoạch.');
  }
  const exec = normalized.executives.find((e) => e.id === executiveId);
  if (!exec) {
    throw new Error('Không tìm thấy nhân sự C-Level đang làm việc.');
  }
  const { cashCost, equityCost } = getRetainExecutiveCost(exec);
  if (normalized.cash < cashCost) {
    throw new Error('Không đủ tiền mặt để thưởng giữ chân nhân sự.');
  }

  const nextEquity =
    normalized.equity > 5
      ? clamp(Number((normalized.equity - equityCost).toFixed(2)), 1, 100)
      : normalized.equity;

  return {
    ...normalized,
    cash: normalized.cash - cashCost,
    equity: nextEquity,
    morale: clamp(normalized.morale + 2, 0, 100),
    executives: normalized.executives.map((e) =>
      e.id === executiveId
        ? { ...e, loyalty: clamp(e.loyalty + 20, 0, 100) }
        : e,
    ),
    replayLog: [
      ...normalized.replayLog,
      { type: 'retain_executive', executiveId },
    ],
  };
}

export function fireExecutive(state: GameState, executiveId: string): GameState {
  const normalized = normalizeGameState(state);
  if (normalized.phase !== 'planning') {
    throw new Error('Chỉ có thể sa thải nhân sự C-Level trong giai đoạn lập kế hoạch.');
  }
  const exec = normalized.executives.find((e) => e.id === executiveId);
  if (!exec) {
    throw new Error('Không tìm thấy nhân sự C-Level cần sa thải.');
  }
  const severance = exec.quarterlySalary;
  if (normalized.cash < severance) {
    throw new Error('Không đủ tiền mặt để chi trả trợ cấp thôi việc 1 quý.');
  }

  return {
    ...normalized,
    cash: normalized.cash - severance,
    morale: clamp(normalized.morale - 4, 0, 100),
    executives: normalized.executives.filter((e) => e.id !== executiveId),
    executivePool: [
      ...normalized.executivePool,
      { ...exec, loyalty: 70 },
    ],
    replayLog: [
      ...normalized.replayLog,
      { type: 'fire_executive', executiveId },
    ],
  };
}

export function hireDepartmentStaff(
  rawState: GameState,
  department: DepartmentId,
): GameState {
  const state = normalizeGameState(rawState);
  if (state.phase !== 'planning') {
    throw new Error('Chỉ có thể tuyển nhân sự trong giai đoạn lập kế hoạch.');
  }
  const cfg = DEPARTMENT_CONFIG[department];
  if (state.departments[department] >= cfg.maxHeadcount) {
    throw new Error(`Bộ phận ${cfg.label} đã đạt giới hạn tối đa.`);
  }
  if (state.cash < cfg.hiringFee) {
    throw new Error('Không đủ tiền mặt để trả phí tuyển dụng.');
  }
  return {
    ...state,
    cash: state.cash - cfg.hiringFee,
    departments: {
      ...state.departments,
      [department]: state.departments[department] + 1,
    },
    replayLog: [
      ...state.replayLog,
      { type: 'hire_department', department },
    ],
  };
}

export function fireDepartmentStaff(
  rawState: GameState,
  department: DepartmentId,
): GameState {
  const state = normalizeGameState(rawState);
  if (state.phase !== 'planning') {
    throw new Error('Chỉ có thể cắt giảm nhân sự trong giai đoạn lập kế hoạch.');
  }
  const cfg = DEPARTMENT_CONFIG[department];
  if (state.departments[department] <= 0) {
    throw new Error(`Bộ phận ${cfg.label} không còn nhân sự để sa thải.`);
  }
  if (state.cash < cfg.severance) {
    throw new Error('Không đủ tiền mặt để trả chi phí đền bù.');
  }
  return {
    ...state,
    cash: state.cash - cfg.severance,
    morale: clamp(state.morale - 4, 0, 100),
    departments: {
      ...state.departments,
      [department]: state.departments[department] - 1,
    },
    replayLog: [
      ...state.replayLog,
      { type: 'fire_department', department },
    ],
  };
}

function computeIpoPreMoneyValuation(
  normalized: GameState,
  strategy: IpoStrategy,
): { preMoneyValuation: number; newBonus: number } {
  const cfo = normalized.executives.find((e) => e.role === 'CFO');
  const cfoIpoMult = cfo ? 1 + cfo.power * 0.04 : 1;
  const sentimentIpoMult =
    normalized.marketSentiment === 'capital_boom' ? 1.12 : 1;
  const { cfoValuationBonus, sentimentValMult } = getValuationModifiers(
    normalized.executives,
    normalized.marketSentiment,
    normalized.industry,
  );

  const isAmbitious = strategy === 'ambitious';
  const multDelta = isAmbitious
    ? normalized.productScore >= 80
      ? 1.8
      : -0.4
    : 0.8;

  const newBonus = clamp(
    Number((normalized.valuationMultiplierBonus + multDelta).toFixed(2)),
    -1,
    5,
  );

  const initialRevenue = normalized.history[0]?.revenue || normalized.revenue || 1;
  const macroCfg = MACRO_CYCLE_CONFIG[normalized.macroCycle];
  const baseIpoValuation = computeCompanyValuation(
    normalized.revenue,
    initialRevenue,
    normalized.productScore,
    newBonus,
    macroCfg.valuationBonus,
    cfoValuationBonus,
    sentimentValMult,
  );
  const preMoneyValuation = clamp(
    Math.round(baseIpoValuation * cfoIpoMult * sentimentIpoMult),
    0,
    MAX_VALUATION,
  );
  return { preMoneyValuation, newBonus };
}

export function previewActiveIpo(
  state: GameState,
  strategy: IpoStrategy,
  offering?: IpoOfferingOptions,
): IpoAccountingSummary {
  const normalized = normalizeGameState(state);
  const { preMoneyValuation } = computeIpoPreMoneyValuation(
    normalized,
    strategy,
  );
  return computeIpoAccounting({
    preMoneyValuation,
    companyCashBefore: normalized.cash,
    founderCashBefore: normalized.founderCash ?? 0,
    preFounderEquityPct: normalized.equity,
    strategy,
    offering,
  });
}

export function executeActiveIpo(
  state: GameState,
  strategy: IpoStrategy,
  continueEndless: boolean,
  companyName: string,
  offering?: IpoOfferingOptions,
): GameState {
  const normalized = normalizeGameState(state);
  if (!isEligibleForIpo(normalized)) {
    throw new Error('Công ty chưa đủ điều kiện niêm yết IPO.');
  }

  const ticker = generateStockTicker(companyName);
  const isAmbitious = strategy === 'ambitious';
  const { preMoneyValuation, newBonus } = computeIpoPreMoneyValuation(
    normalized,
    strategy,
  );
  const accounting = computeIpoAccounting({
    preMoneyValuation,
    companyCashBefore: normalized.cash,
    founderCashBefore: normalized.founderCash ?? 0,
    preFounderEquityPct: normalized.equity,
    strategy,
    offering,
  });

  const initialRevenue = normalized.history[0]?.revenue || normalized.revenue || 1;
  const allowEndless = continueEndless && !normalized.challengeDate;
  const replayEntry: ReplayCommand = {
    type: 'execute_ipo',
    strategy,
    continueEndless,
    companyName,
    ...(offering ? { offering } : {}),
  };

  if (!allowEndless) {
    const revenueGrowthMultiple = Number(
      (normalized.revenue / Math.max(1, initialRevenue)).toFixed(1),
    );
    const founderCashNote =
      accounting.netSecondaryProceeds > 0
        ? `Founder thu về ${formatCurrency(accounting.netSecondaryProceeds)} tiền mặt từ bán cổ phần thứ cấp`
        : 'Founder không bán cổ phần thứ cấp (thu $0 tiền mặt, giữ nguyên toàn bộ cổ phần sau pha loãng)';
    return {
      ...normalized,
      phase: 'gameover',
      cash: accounting.companyCashAfter,
      founderCash: accounting.founderCashAfter,
      equity: accounting.capTable.founderPct,
      valuation: accounting.postMoneyValuation,
      valuationMultiplierBonus: newBonus,
      hasIpoed: true,
      ipoTicker: ticker,
      ipoAccounting: accounting,
      replayLog: [...normalized.replayLog, replayEntry],
      endgame: {
        victory: true,
        exitTier: 'ipo',
        exitTitle: `IPO (${ticker}) — Niêm yết đại chúng thành công`,
        exitSummary: `Công ty rung chuông niêm yết mã ${ticker} (${
          isAmbitious ? 'Định giá tham vọng' : 'Định giá thận trọng'
        }) với vốn hóa ${formatCurrency(accounting.postMoneyValuation)}: quỹ công ty nhận ròng ${formatCurrency(accounting.netPrimaryProceeds)}, ${founderCashNote}.`,
        valuation: accounting.postMoneyValuation,
        founderPayout: accounting.netSecondaryProceeds,
        finalRevenue: normalized.revenue,
        annualizedRevenue: normalized.revenue * 4,
        revenueGrowthMultiple,
        quartersSurvived: Math.max(
          1,
          normalized.history.filter((h) => h.quarter > 0).length,
        ),
        ipoSummary: accounting,
      },
    };
  }

  const nextMacro = getMacroCycleForQuarter(normalized.quarter, 'endless');
  return {
    ...normalized,
    gameMode: 'endless',
    maxQuarters: MAX_ENDLESS_QUARTERS,
    macroCycle: nextMacro,
    activeMacroShock: null,
    macroShockQuartersLeft: 0,
    cash: accounting.companyCashAfter,
    founderCash: accounting.founderCashAfter,
    equity: accounting.capTable.founderPct,
    valuation: accounting.postMoneyValuation,
    valuationMultiplierBonus: newBonus,
    hasIpoed: true,
    ipoTicker: ticker,
    ipoAccounting: accounting,
    replayLog: [...normalized.replayLog, replayEntry],
  };
}

export function submitQuarterActions(
  state: GameState,
  actionIds: [ActionId, ActionId],
  customRng?: () => number,
  termSheet?: TermSheetType,
): GameState {
  const normalized = normalizeGameState(state);
  if (normalized.phase !== 'planning') {
    throw new Error('Chỉ có thể chốt quyết định khi đang ở giai đoạn lập kế hoạch.');
  }
  if (actionIds[0] === actionIds[1]) {
    throw new Error('Vui lòng chọn 2 quyết định khác nhau trong cùng một quý.');
  }

  const availability = getAvailableActions(normalized);
  for (const id of actionIds) {
    const item = availability.find((a) => a.definition.id === id);
    if (!item || !item.available) {
      throw new Error(item?.reason ?? `Hành động ${id} không khả dụng.`);
    }
  }

  const rng = customRng ?? createSeededRng(normalized.seed, normalized.rngStep);
  const dueIdx = normalized.pendingConsequences.findIndex(
    (c) => c.triggerQuarter <= normalized.quarter,
  );

  if (dueIdx >= 0) {
    const due = normalized.pendingConsequences[dueIdx];
    const remainingConsequences = normalized.pendingConsequences.filter(
      (_, i) => i !== dueIdx,
    );
    const event = buildConsequenceEvent(
      due,
      normalized.competitors,
      normalized.difficulty,
      normalized.valuation,
    );
    return {
      ...normalized,
      phase: 'event',
      rngStep: normalized.rngStep + 1,
      activeEvent: event,
      pendingActions: actionIds,
      pendingTermSheet: actionIds.includes('fundraise')
        ? termSheet ?? 'clean_standard'
        : null,
      pendingConsequences: remainingConsequences,
    };
  }

  const industryConfig = INDUSTRIES[normalized.industry] ?? INDUSTRIES.saas_ai;
  const { event, nextSeenIds } = pickMarketEvent(
    normalized.seenEventIds,
    industryConfig.preferredEventCategories,
    rng,
    {
      industry: normalized.industry,
      quarter: normalized.quarter,
      lastQuarterBurn: normalized.lastQuarterBurn,
      valuation: normalized.valuation,
      cash: normalized.cash,
      revenue: normalized.revenue,
      difficulty: normalized.difficulty,
      executives: normalized.executives,
      competitors: normalized.competitors,
      morale: normalized.morale,
    },
  );

  return {
    ...normalized,
    phase: 'event',
    rngStep: normalized.rngStep + 1,
    activeEvent: event,
    pendingActions: actionIds,
    pendingTermSheet: actionIds.includes('fundraise')
      ? termSheet ?? 'clean_standard'
      : null,
    seenEventIds: nextSeenIds,
  };
}

function buildEndgameVictory(
  state: GameState,
  finalRevenue: number,
  valuation: number,
  equity: number,
  forcedTier?: ExitTier,
  quartersSurvived?: number,
  fundingRoundsOverride?: FundingRoundRecord[],
  lastQuarterBurnOverride?: number,
  moraleOverride?: number,
  productScoreOverride?: number,
  techDebtOverride?: number,
): EndgameReport {
  const initialRevenue = state.history[0]?.revenue || 1;
  const waterfall = computeExitWaterfall(
    valuation,
    equity,
    fundingRoundsOverride ?? state.fundingRounds ?? [],
  );
  return evaluateEndgameExit({
    difficulty: state.difficulty,
    finalRevenue,
    initialRevenue,
    valuation,
    productScore: productScoreOverride ?? state.productScore,
    equity,
    lastQuarterBurn: lastQuarterBurnOverride ?? state.lastQuarterBurn,
    morale: moraleOverride ?? state.morale,
    techDebt: techDebtOverride ?? state.techDebt,
    quartersSurvived: quartersSurvived ?? state.maxQuarters,
    waterfall,
    forcedTier,
  });
}

function advanceCompetitors(
  competitors: Competitor[],
  macroCycle: MacroCycle,
  hitLeader: boolean,
  predatoryHitAll = false,
  rivalReactions: Record<string, string> = {},
): Competitor[] {
  const active = competitors.filter((c) => !c.isAcquired);
  const leaderId =
    active.length > 0
      ? active.reduce((best, c) => (c.revenue > best.revenue ? c : best)).id
      : null;

  return competitors.map((c) => {
    if (c.isAcquired) return c;
    const personality = c.personality ?? 'cautious';

    if (hitLeader && c.id === leaderId) {
      const strikeImpact =
        personality === 'deep_pocket'
          ? 0.92
          : personality === 'aggressive'
            ? 0.9
            : 0.85;
      const nextRev = Math.max(5_000, Math.round(c.revenue * strikeImpact));
      const nextProd = clamp(c.productScore - 3, 10, 98);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
        lastReaction:
          personality === 'aggressive'
            ? 'Phản công giữ khách hàng chủ chốt'
            : personality === 'deep_pocket'
              ? 'Bơm tiền giữ chân đội ngũ'
              : 'Co cụm bảo vệ thị phần cốt lõi',
      };
    }

    if (predatoryHitAll) {
      const warFactor =
        personality === 'deep_pocket'
          ? 0.98
          : personality === 'aggressive'
            ? 0.96
            : 0.88;
      const prodDelta = personality === 'deep_pocket' ? 3 : 2;
      const nextRev = Math.max(5_000, Math.round(c.revenue * warFactor));
      const nextProd = clamp(c.productScore + prodDelta, 10, 98);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
        lastReaction:
          rivalReactions[c.id] ??
          (personality === 'aggressive'
            ? 'Đáp trả chiến tranh giá quyết liệt'
            : personality === 'deep_pocket'
              ? 'Bơm vốn bảo vệ thị phần'
              : 'Nhường giá thấp, giữ biên lợi nhuận'),
      };
    }

    const baseGrowth =
      personality === 'aggressive'
        ? macroCycle === 'boom'
          ? 1.12
          : macroCycle === 'recession'
            ? 1.0
            : 1.07
        : personality === 'deep_pocket'
          ? macroCycle === 'boom'
            ? 1.1
            : macroCycle === 'recession'
              ? 1.02
              : 1.06
          : macroCycle === 'boom'
            ? 1.07
            : macroCycle === 'recession'
              ? 1.04
              : 1.05;

    const prodGain = personality === 'cautious' ? 3 : 2;
    const nextRev = Math.max(5_000, Math.round(c.revenue * baseGrowth));
    const nextProd = clamp(c.productScore + prodGain, 10, 98);
    const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
    return {
      ...c,
      revenue: nextRev,
      productScore: nextProd,
      valuation: nextVal,
      lastReaction:
        rivalReactions[c.id] ??
        (personality === 'aggressive'
          ? 'Đẩy mạnh đốt tiền mở rộng thị phần'
          : personality === 'deep_pocket'
            ? 'Tích lũy vốn, theo dõi cơ hội M&A'
            : 'Tăng trưởng chắc chắn, tối ưu sản phẩm'),
    };
  });
}

export function resolveQuarterEvent(
  rawState: GameState,
  choiceId: string,
  customRng?: () => number,
): GameState {
  const state = normalizeGameState(rawState);
  if (state.phase !== 'event' || !state.activeEvent || !state.pendingActions) {
    throw new Error('Không có sự kiện thị trường đang chờ xử lý.');
  }
  const rng = customRng ?? createSeededRng(state.seed, state.rngStep);

  const choice = state.activeEvent.choices.find((c) => c.id === choiceId);
  if (!choice) {
    throw new Error('Lựa chọn sự kiện không hợp lệ.');
  }

  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const macroCfg = MACRO_CYCLE_CONFIG[state.macroCycle];
  const activeShock =
    state.gameMode === 'standard' ? (state.activeMacroShock ?? null) : null;
  const isEfficiencyEra = state.gameMode === 'standard' && state.quarter >= 8;
  const hasRivalCounter =
    state.pendingActions.includes('competitive_strike') ||
    state.pendingActions.includes('b2b_sales');

  const cto = state.executives.find((e) => e.role === 'CTO');
  const cmo = state.executives.find((e) => e.role === 'CMO');
  let sentiment = state.marketSentiment;
  const { effectiveTam, saturation } = computeMarketSaturation(state);
  const growthSaturationFactor = Math.max(0.08, saturation);
  const effectiveCac = computeEffectiveCac(state);
  const preQuarterRunwayMonths = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );

  let cash = state.cash;
  let baseBurnRate = state.baseBurnRate;
  let productScore = state.productScore + (cto ? cto.power * 2 : 0);
  let users = state.users;
  let arpu = state.arpu;
  let morale = state.morale;
  let equity = state.equity;
  let fundingRound = state.fundingRound;
  const nextFundingRounds = [...(state.fundingRounds ?? [])];
  let valuationMultiplierBonus = state.valuationMultiplierBonus;
  const engCount = Math.max(0, state.departments?.engineers ?? 0);
  const salesCount = Math.max(0, state.departments?.sales ?? 0);
  const opsCount = Math.max(0, state.departments?.ops ?? 0);
  let oneTimeActionCost = 0;
  let hitLeader = false;
  let predatoryHitRivals = false;
  let predatoryPricingQuarters = state.predatoryPricingQuarters;
  let actionRevenueMultiplier = 1;
  let extraBurnFromActions = 0;
  let extraTechDebtFromActions = 0;
  let rivalSquadRaidOutcome: 'win' | 'fail' | null = null;
  let debtSprintFailed = false;
  const gambleOutcomes: GambleOutcome[] = [];
  const cLevelLoyaltyDeltaFromActions: Partial<Record<ExecutiveRole, number>> = {};

  const rollActionGamble = (actionId: ActionId): { success: boolean; effectiveChance: number } => {
    const def = ACTION_DEFINITIONS[actionId];
    const info = getEffectiveGambleInfo(def, state);
    const effectiveChance = info?.effectiveChance ?? 0.5;
    return {
      success: rng() < effectiveChance,
      effectiveChance,
    };
  };

  const diminishingNotes: string[] = [];
  const isLowRunwayForTurn = preQuarterRunwayMonths < LOW_RUNWAY_WARNING_MONTHS;
  for (const actionId of state.pendingActions) {
    const def = ACTION_DEFINITIONS[actionId];
    const sprintProfile =
      actionId === 'product_sprint' ? getProductSprintProfile(state) : null;
    const isLowRunwayDiscounted =
      isLowRunwayForTurn &&
      (actionId === 'all_in_ai_pivot' || actionId === 'predatory_pricing');
    oneTimeActionCost += sprintProfile
      ? sprintProfile.cost
      : isLowRunwayDiscounted
        ? actionId === 'all_in_ai_pivot'
          ? 30_000
          : 12_000
        : def.oneTimeCost;
    const streak = state.actionStreaks?.[actionId] ?? 0;
    const applyDiminishing = hasDiminishingReturns(actionId);
    const dimMult = applyDiminishing ? getActionDiminishingMultiplier(streak) : 1;
    if (streak >= 1 && applyDiminishing) {
      diminishingNotes.push(
        `Lặp ${def.title} (${streak + 1} quý): hiệu quả giảm còn ${Math.round(dimMult * 100)}%`,
      );
    }

    switch (actionId) {
      case 'product_sprint': {
        const rawGain =
          10 + (cto ? cto.power * 2 : 0) + Math.min(8, Math.floor(engCount * 0.8));
        const qualityMult = sprintProfile?.qualityMult ?? 1;
        productScore += Math.max(2, Math.round(rawGain * dimMult * qualityMult));
        if (productScore >= 55) {
          users += Math.round(35 * growthSaturationFactor * dimMult);
        }
        morale -= sprintProfile?.moralePenalty ?? 4;
        break;
      }
      case 'growth_campaign': {
        const growthForecast = computeGrowthCampaignForecast(state);
        users += growthForecast.estimatedUsers;
        morale -= 2;
        break;
      }
      case 'ops_optimization': {
        const cutPct = 0.065 * dimMult;
        baseBurnRate = Math.round(baseBurnRate * (1 - cutPct));
        morale -= 3;
        if (streak >= 2) {
          productScore -= 2;
        }
        break;
      }
      case 'team_culture':
        morale += Math.max(4, Math.round(14 * dimMult));
        productScore += Math.max(1, Math.round(2 * dimMult));
        break;
      case 'b2b_sales': {
        const arpuCapFactor = clamp(
          1 - Math.max(0, arpu / Math.max(1, industryConfig.initialArpu) - 1.2) * 0.9,
          0.1,
          1,
        );
        const salesArpuLift =
          (0.028 + Math.min(0.03, salesCount * 0.006)) * dimMult * arpuCapFactor;
        arpu = Math.round(arpu * (1 + salesArpuLift));
        users += Math.max(
          5,
          Math.round((22 + salesCount * 3) * growthSaturationFactor * dimMult),
        );
        morale -= 3;
        break;
      }
      case 'competitive_strike':
        hitLeader = true;
        users += Math.round(users * 0.06 * growthSaturationFactor * dimMult);
        morale -= 7;
        break;
      case 'fundraise': {
        const round = FUNDING_ROUNDS[fundingRound];
        if (round) {
          const offers = getTermSheetOffers(state, fundingRound);
          const chosenType = state.pendingTermSheet ?? 'clean_standard';
          const offer =
            offers.find((o) => o.type === chosenType) ?? offers[0];
          if (offer) {
            const creditCrunchCashFactor =
              activeShock === 'credit_crunch' ? 0.75 : 1;
            const creditCrunchDilution =
              activeShock === 'credit_crunch' ? 5 : 0;
            const actualCashGain = Math.round(
              offer.cashGain * creditCrunchCashFactor,
            );
            const actualDilution =
              creditCrunchDilution > 0
                ? Math.min(44, offer.equityDilution + creditCrunchDilution)
                : offer.equityDilution;
            cash += actualCashGain;
            equity = clamp(equity - actualDilution, 1, 100);
            baseBurnRate += offer.baseBurnIncrease;
            morale += offer.moraleBonus;
            valuationMultiplierBonus += offer.valuationMultiplierBonus;
            nextFundingRounds.push({
              roundIndex: fundingRound,
              roundName: round.name,
              quarter: state.quarter,
              termSheet: offer.type,
              cashRaised: actualCashGain,
              equityDiluted: actualDilution,
              liquidationPreferenceMultiple: offer.liquidationPreferenceMultiple,
              convertibleDebt: offer.convertibleDebt,
            });
            fundingRound += 1;
          }
        }
        break;
      }
      case 'gray_hat_viral': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          users = Math.round(users * 1.45);
          if (isLowRunwayForTurn) cash += 10_000;
        } else {
          cash -= isLowRunwayForTurn ? 18_000 : 22_000;
          morale -= 12;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'all_in_ai_pivot': {
        baseBurnRate += isLowRunwayForTurn ? 4_000 : 6_000;
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          productScore += 25;
          valuationMultiplierBonus += 0.9;
        } else {
          valuationMultiplierBonus -= 0.4;
          morale -= 8;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'predatory_pricing':
        users = Math.round(users * 1.38);
        predatoryHitRivals = true;
        predatoryPricingQuarters = Math.max(predatoryPricingQuarters, 2);
        morale -= 4;
        break;
      case 'enterprise_whale_bet': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          cash += 200_000;
          arpu = Math.round(arpu * 1.18);
        } else {
          morale -= isLowRunwayForTurn ? 12 : 16;
          productScore -= 4;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'founder_stunt_pr': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          users = Math.round(users * 1.35);
          valuationMultiplierBonus += 0.5;
          if (isLowRunwayForTurn) cash += 10_000;
        } else {
          morale -= isLowRunwayForTurn ? 12 : 14;
          cLevelLoyaltyDeltaFromActions.CMO =
            (cLevelLoyaltyDeltaFromActions.CMO ?? 0) - 18;
          cLevelLoyaltyDeltaFromActions.CFO =
            (cLevelLoyaltyDeltaFromActions.CFO ?? 0) - 18;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'hardcore_layoffs':
        baseBurnRate = Math.round(baseBurnRate * (isLowRunwayForTurn ? 0.65 : 0.7));
        cash += isLowRunwayForTurn ? 35_000 : 25_000;
        morale -= isLowRunwayForTurn ? 18 : 22;
        productScore -= isLowRunwayForTurn ? 4 : 6;
        break;
      case 'aggressive_data_monetization': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          actionRevenueMultiplier *= 1.4;
          if (isLowRunwayForTurn) cash += 15_000;
        } else {
          users = Math.round(users * (isLowRunwayForTurn ? 0.84 : 0.78));
          morale -= 10;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'regulatory_arbitrage': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          users = Math.round(users * 1.4);
          valuationMultiplierBonus += 0.6;
        } else {
          cash -= isLowRunwayForTurn ? 45_000 : 55_000;
          morale -= 10;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'poach_rival_squad': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          productScore += 7;
          users = Math.round(users * 1.1);
          rivalSquadRaidOutcome = 'win';
          cLevelLoyaltyDeltaFromActions.CTO =
            (cLevelLoyaltyDeltaFromActions.CTO ?? 0) + 6;
        } else {
          cash -= 18_000;
          morale -= 8;
          rivalSquadRaidOutcome = 'fail';
          cLevelLoyaltyDeltaFromActions.CMO =
            (cLevelLoyaltyDeltaFromActions.CMO ?? 0) - 10;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'debt_for_speed_sprint': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          users = Math.round(users * 1.18);
          arpu = Math.round(arpu * 1.05);
          extraTechDebtFromActions += 14;
          cLevelLoyaltyDeltaFromActions.CTO =
            (cLevelLoyaltyDeltaFromActions.CTO ?? 0) - 8;
        } else {
          morale -= 6;
          productScore -= 4;
          extraTechDebtFromActions += 18;
          debtSprintFailed = true;
          cLevelLoyaltyDeltaFromActions.CTO =
            (cLevelLoyaltyDeltaFromActions.CTO ?? 0) - 14;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
      case 'cfo_structured_credit': {
        const { success, effectiveChance } = rollActionGamble(actionId);
        if (success) {
          cash += 85_000;
          baseBurnRate += 4_000;
          cLevelLoyaltyDeltaFromActions.CFO =
            (cLevelLoyaltyDeltaFromActions.CFO ?? 0) + 8;
        } else {
          extraBurnFromActions += 12_000;
          morale -= 6;
          cLevelLoyaltyDeltaFromActions.CFO =
            (cLevelLoyaltyDeltaFromActions.CFO ?? 0) - 12;
        }
        gambleOutcomes.push({
          actionId,
          actionTitle: def.title,
          success,
          effectiveChance,
          summary: success
            ? def.gamble!.successLabel
            : def.gamble!.failureLabel,
        });
        break;
      }
    }
  }

  // Competitive pressure: strong active rivals & reactive personalities dampen organic growth
  const playerGrowthRatio =
    (users - state.users) / Math.max(100, state.users);
  const acquiredRivalsCount = (state.competitors ?? []).filter(
    (c) => c.isAcquired,
  ).length;
  const b2bOrStrikeStacked =
    (state.actionStreaks?.b2b_sales ?? 0) >= 2 ||
    state.pendingActions.includes('competitive_strike');
  const rivalPressure = computeActiveRivalPressure({
    competitors: state.competitors ?? [],
    playerGrowthRatio,
    playerPriceWar: predatoryHitRivals || state.predatoryPricingQuarters > 0,
    playerProductScore: productScore,
    playerMorale: morale,
    preQuarterRunwayMonths,
    cmoPower: cmo?.power ?? 0,
    difficulty: state.difficulty,
    acquiredRivalsCount,
    b2bOrStrikeStacked,
  });

  const activeRivals = (state.competitors ?? []).filter((c) => !c.isAcquired);
  const maxRivalScore =
    activeRivals.length > 0
      ? Math.max(...activeRivals.map((c) => c.productScore))
      : 0;
  const rawRivalDrag =
    maxRivalScore > productScore ? (maxRivalScore - productScore) * 0.001 : 0;
  const rivalDragMitigation = cmo ? Math.max(0.25, 1 - cmo.power * 0.25) : 1;
  const rivalDrag =
    rawRivalDrag * rivalDragMitigation + rivalPressure.extraRivalDrag;

  const cmoOrganicBonus = cmo ? cmo.power * 0.014 : 0;
  const organicRate = clamp(
    (productScore - 35) * 0.0014 +
      (morale - 50) * 0.0008 -
      rivalDrag +
      cmoOrganicBonus,
    -0.08,
    0.06,
  );
  const rawOrganicDelta = Math.round(users * organicRate);
  users +=
    rawOrganicDelta > 0
      ? Math.round(rawOrganicDelta * growthSaturationFactor)
      : rawOrganicDelta;

  const eff = choice.effect;
  sentiment = eff.marketSentimentOverride ?? state.marketSentiment;
  let auctionAcquiredRivalId: string | null = null;
  let auctionWinningRivalId: string | null = null;
  let auctionNote: string | null = null;
  let auctionExitTier: 'acquisition' | undefined = eff.immediateExitTier;
  let auctionExitDiscount: number | undefined = eff.exitValuationDiscount;
  let acceptedDealAmount: number | undefined = eff.exitDealValue;

  if (eff.auctionAction && state.activeEvent.auction) {
    const auctionRes = resolveAuctionChoice({
      auction: state.activeEvent.auction,
      action: eff.auctionAction,
      playerCash: cash,
      difficulty: state.difficulty,
      rng,
    });
    cash += auctionRes.cashDelta;
    users += auctionRes.usersDelta;
    productScore += auctionRes.productDelta;
    arpu = Math.round(arpu * auctionRes.arpuMultiplier);
    valuationMultiplierBonus += auctionRes.valuationMultiplierDelta;
    morale += auctionRes.moraleDelta;
    auctionAcquiredRivalId = auctionRes.acquiredRivalId;
    auctionWinningRivalId = auctionRes.winningRivalId;
    auctionNote = auctionRes.summaryNote;
    if (auctionRes.acceptedTakeover) {
      auctionExitTier = 'acquisition';
      auctionExitDiscount = auctionRes.exitValuationDiscount;
      if (auctionRes.acceptedDealAmount !== undefined) {
        acceptedDealAmount = auctionRes.acceptedDealAmount;
      }
    }
  }

  if (eff.cashDelta) cash += eff.cashDelta;
  if (eff.baseBurnDelta) baseBurnRate += eff.baseBurnDelta;
  if (eff.productDelta) productScore += eff.productDelta;
  if (eff.usersDelta) users += eff.usersDelta;
  if (eff.moraleDelta) morale += eff.moraleDelta;
  if (eff.arpuMultiplier) arpu = Math.round(arpu * eff.arpuMultiplier);
  if (eff.equityDelta) equity = clamp(equity + eff.equityDelta, 1, 100);
  if (eff.valuationMultiplierDelta) {
    valuationMultiplierBonus += eff.valuationMultiplierDelta;
  }

  let effectiveRevenueMultiplier = eff.revenueMultiplier ?? 1;
  const crashThreshold = eff.crashIfLowProduct
    ? Math.max(20, eff.crashIfLowProduct.threshold - (cto ? cto.power * 6 : 0))
    : 0;

  if (eff.crashIfLowProduct && productScore < crashThreshold) {
    users = Math.round(users * eff.crashIfLowProduct.usersMultiplier);
    morale += eff.crashIfLowProduct.moraleDelta;
    if (eff.crashIfLowProduct.productDelta) {
      productScore += eff.crashIfLowProduct.productDelta;
    }
    effectiveRevenueMultiplier = 1;
  } else if (eff.usersMultiplier) {
    if (eff.usersMultiplier > 1) {
      users += Math.round(
        users * (eff.usersMultiplier - 1) * growthSaturationFactor,
      );
    } else {
      users = Math.round(users * eff.usersMultiplier);
    }
  }

  if (sentiment === 'tech_wave' && users > state.users) {
    users += Math.round((users - state.users) * 0.15 * growthSaturationFactor);
  }

  const opsCostFactor = Math.max(0.65, 1 - opsCount * 0.035);
  const scalingTrap = computeScalingTrap({
    prevUsers: state.users,
    newUsers: users,
    saturation,
    effectiveCac,
    grossMargin: industryConfig.grossMargin,
    opsCostFactor,
    preQuarterRunwayMonths,
    difficulty: state.difficulty,
  });

  const baseCompoundRisk = computeCompoundRisk({
    currentTechDebt:
      state.activeEvent.id === 'consequence_tech_debt_outage' &&
      choiceId === 'emergency_refactor_freeze'
        ? Math.max(0, state.techDebt - 25)
        : state.techDebt,
    actionsTaken: state.pendingActions,
    gambleOutcomes,
    users,
    ctoPower: cto?.power ?? 0,
    engCount,
    morale,
    scalingTechDebtDelta:
      scalingTrap.techDebtDelta +
      extraTechDebtFromActions +
      (eff.techDebtDelta ?? 0),
    difficulty: state.difficulty,
  });

  const coreSpamActions = new Set<ActionId>([
    'product_sprint',
    'b2b_sales',
    'ops_optimization',
    'growth_campaign',
    'competitive_strike',
  ]);
  const coreStreaks = state.pendingActions
    .filter((id) => coreSpamActions.has(id))
    .map((id) => state.actionStreaks?.[id] ?? 0);
  const maxCoreStreak = coreStreaks.length > 0 ? Math.max(...coreStreaks) : 0;
  let spamRevPenalty = 0;
  if (maxCoreStreak >= 2) {
    const basePenalty = maxCoreStreak >= 3 ? 0.085 : 0.04;
    const opsSpamExtra =
      state.pendingActions.includes('ops_optimization') &&
      (state.actionStreaks?.ops_optimization ?? 0) >= 2
        ? 0.08
        : 0;
    spamRevPenalty = Math.min(0.42, basePenalty + opsSpamExtra);
  }

  // Tech debt decay, ops morale stability & user churn
  const hasProductSprint = state.pendingActions.includes('product_sprint');
  const techDebtDecay = Math.max(
    1,
    (users > 3_000 ? 4 : 3) -
      (hasProductSprint ? 1 : 0) -
      (cto ? 1 : 0) -
      (engCount >= 5 ? 1 : 0),
  );
  productScore -= techDebtDecay + baseCompoundRisk.extraProductDecay;
  morale += Math.min(4, Math.floor(opsCount / 2));

  const bigRivalChurn =
    activeShock === 'big_rival_entry'
      ? hasRivalCounter
        ? 0.012
        : 0.025
      : 0;
  const churnFloor = productScore >= 75 ? 0.015 : 0.03;
  const churnRate = clamp(
    0.03 -
      (productScore >= 75 ? 0.015 : productScore >= 60 ? 0.006 : 0) +
      ((100 - clamp(productScore, 0, 100)) / 100) * 0.045 +
      ((100 - clamp(morale, 0, 100)) / 100) * 0.008 +
      baseCompoundRisk.extraMoraleChurn +
      rivalPressure.extraChurn +
      bigRivalChurn,
    churnFloor,
    0.18,
  );
  if (productScore >= 45 || (state.industry === 'commerce' && productScore >= 40)) {
    const commerceViralMult = state.industry === 'commerce' ? 1.25 : 1;
    const womUsers = Math.round(
      Math.max(1, productScore - 42) * 1.8 * growthSaturationFactor * commerceViralMult,
    );
    users += womUsers;
  }
  users = Math.max(0, Math.round(users * (1 - churnRate)));
  users = Math.min(effectiveTam, users);

  // Handle C-Level drama & poaching resolution
  let nextExecutives = state.executives.map((exec) => {
    const roleDelta =
      (eff.executiveLoyaltyDeltas?.[exec.role] ?? 0) +
      (cLevelLoyaltyDeltaFromActions[exec.role] ?? 0);
    return roleDelta !== 0
      ? { ...exec, loyalty: clamp(exec.loyalty + roleDelta, 0, 100) }
      : exec;
  });
  let nextExecutivePool = [...state.executivePool];
  let poachedCompetitorId: string | null = null;

  if (eff.poachResolution) {
    const { executiveId, competitorId, mode } = eff.poachResolution;
    const targetExec = nextExecutives.find((e) => e.id === executiveId);
    if (targetExec) {
      if (mode === 'counter_offer') {
        nextExecutives = nextExecutives.map((e) =>
          e.id === executiveId
            ? {
                ...e,
                quarterlySalary: Math.round(e.quarterlySalary * 1.2),
                loyalty: clamp(e.loyalty + 25, 0, 100),
              }
            : e,
        );
      } else if (mode === 'vision_persuade') {
        const successOdds = clamp(morale / 100, 0.15, 0.95);
        if (rng() < successOdds) {
          morale += 3;
          nextExecutives = nextExecutives.map((e) =>
            e.id === executiveId
              ? { ...e, loyalty: clamp(e.loyalty + 12, 0, 100) }
              : e,
          );
        } else {
          nextExecutives = nextExecutives.filter((e) => e.id !== executiveId);
          nextExecutivePool = [
            ...nextExecutivePool,
            { ...targetExec, loyalty: 70 },
          ];
          poachedCompetitorId = competitorId;
        }
      } else if (mode === 'let_go') {
        nextExecutives = nextExecutives.filter((e) => e.id !== executiveId);
        nextExecutivePool = [
          ...nextExecutivePool,
          { ...targetExec, loyalty: 70 },
        ];
        poachedCompetitorId = competitorId;
      }
    }
  }

  baseBurnRate = Math.max(MIN_BASE_BURN_RATE, baseBurnRate);
  productScore = clamp(Math.round(productScore), 0, 100);
  morale = clamp(Math.round(morale), 0, 100);
  equity = clamp(Number(equity.toFixed(2)), 1, 100);
  valuationMultiplierBonus = clamp(
    Number(valuationMultiplierBonus.toFixed(2)),
    -1,
    5,
  );
  users = Math.max(0, users);

  const isPredatoryActive = predatoryPricingQuarters > 0;
  if (
    productScore >= 60 &&
    hasProductSprint &&
    (state.actionStreaks?.product_sprint ?? 0) < 2
  ) {
    arpu = Math.round(arpu * 1.025);
  }
  const bigRivalArpuFactor =
    activeShock === 'big_rival_entry'
      ? hasRivalCounter
        ? 0.96
        : 0.92
      : 1;
  const effectiveArpu = Math.round(
    (isPredatoryActive ? arpu * 0.7 : arpu) *
      rivalPressure.arpuPenaltyFactor *
      bigRivalArpuFactor,
  );
  if (isPredatoryActive) {
    extraBurnFromActions += 18_000;
    predatoryPricingQuarters -= 1;
  }
  if (
    isEfficiencyEra &&
    state.pendingActions.includes('growth_campaign') &&
    (state.actionStreaks?.growth_campaign ?? 0) >= 1
  ) {
    extraBurnFromActions += 34_000;
  }

  let quarterRevenue = computeQuarterlyRevenue(
    users,
    productScore,
    effectiveArpu,
    industryConfig.revenueBias,
    macroCfg.revenueMultiplier,
  );
  const combinedRevMult = effectiveRevenueMultiplier * actionRevenueMultiplier;
  if (combinedRevMult !== 1) {
    quarterRevenue = Math.round(quarterRevenue * combinedRevMult);
  }
  const moraleEfficiencyFactor = morale <= 10 ? 0.99 : 1;
  if (moraleEfficiencyFactor < 1) {
    quarterRevenue = Math.round(quarterRevenue * moraleEfficiencyFactor);
  }
  if (spamRevPenalty > 0) {
    quarterRevenue = Math.round(quarterRevenue * (1 - spamRevPenalty));
  }
  if (activeShock === 'recession') {
    quarterRevenue = Math.round(
      quarterRevenue * (state.difficulty === 'hard' ? 0.82 : 0.86),
    );
  }
  if (
    isEfficiencyEra &&
    !state.pendingActions.includes('ops_optimization') &&
    !state.pendingActions.includes('b2b_sales') &&
    users >= 800
  ) {
    quarterRevenue = Math.round(quarterRevenue * 0.85);
  }

  const activeCfo = nextExecutives.find((e) => e.role === 'CFO');
  const cfoBurnFactor = activeCfo ? 1 - activeCfo.power * 0.03 : 1;
  const execSalaries = nextExecutives.reduce(
    (sum, e) => sum + e.quarterlySalary,
    0,
  );
  const deptPayroll = computeDepartmentPayroll(state.departments);
  const productEfficiencyFactor =
    productScore >= 75 ? 0.82 : productScore >= 65 ? 0.9 : 1;
  const tamNormalizedUsers = Math.round(
    users * (60_000 / Math.max(30_000, industryConfig.tam)),
  );
  const variableCost = Math.round(
    (Math.round(quarterRevenue * (1 - industryConfig.grossMargin)) +
      Math.round(tamNormalizedUsers * 7)) *
      opsCostFactor *
      productEfficiencyFactor,
  );
  const burnEscalation = computeBurnEscalation({
    departments: state.departments,
    executivesCount: nextExecutives.length,
    users,
    tam: industryConfig.tam,
    fundingRound,
    quarter: state.quarter,
    burnBias: industryConfig.burnBias,
    cfoBurnFactor,
    difficulty: state.difficulty,
  });
  let totalQuarterBurn = Math.max(
    0,
    Math.round(baseBurnRate * industryConfig.burnBias * cfoBurnFactor) +
      deptPayroll +
      variableCost +
      scalingTrap.scalingCost +
      burnEscalation.escalationCost +
      execSalaries +
      oneTimeActionCost +
      extraBurnFromActions +
      (eff.burnDelta ?? 0),
  );

  if (sentiment === 'macro_caution') {
    totalQuarterBurn = Math.round(totalQuarterBurn * 1.05);
    if (quarterRevenue >= totalQuarterBurn) {
      quarterRevenue = Math.round(quarterRevenue * 1.1);
    }
  }
  if (activeShock === 'credit_crunch') {
    totalQuarterBurn = Math.round(totalQuarterBurn * 1.08);
  }

  const newCash = cash + quarterRevenue - totalQuarterBurn;
  const netCashFlow = newCash - state.cash;

  // Loyalty drift for remaining executives
  nextExecutives = nextExecutives.map((exec) => {
    let drift = 0;
    if (morale >= 70) drift += 3;
    else if (morale < 45) drift -= 7;
    else if (morale < 60) drift -= 3;

    if (quarterRevenue > state.revenue) drift += 2;
    else if (quarterRevenue < state.revenue) drift -= 3;

    if (newCash < totalQuarterBurn * 2) drift -= 5;

    return {
      ...exec,
      loyalty: clamp(exec.loyalty + drift, 0, 100),
    };
  });

  const initialRevenue = state.history[0]?.revenue || quarterRevenue || 1;
  const isBankrupt = newCash <= 0;
  const nextLowMoraleQuarters =
    morale <= 0 ? (state.lowMoraleQuarters ?? 0) + 1 : 0;
  const isBurnout =
    !isBankrupt && nextLowMoraleQuarters >= MORALE_BURNOUT_STREAK_LIMIT;

  const { cfoValuationBonus, sentimentValMult } = getValuationModifiers(
    nextExecutives,
    sentiment,
    state.industry,
  );

  const shockValuationBonus = activeShock === 'recession' ? -0.5 : 0;
  const quarterValuation =
    isBankrupt || isBurnout
      ? 0
      : computeCompanyValuation(
          quarterRevenue,
          initialRevenue,
          productScore,
          valuationMultiplierBonus,
          macroCfg.valuationBonus + shockValuationBonus,
          cfoValuationBonus,
          sentimentValMult,
        );

  let nextCompetitors = advanceCompetitors(
    state.competitors ?? [],
    state.macroCycle,
    hitLeader,
    predatoryHitRivals,
    rivalPressure.rivalReactions,
  );
  if (
    activeShock === 'big_rival_entry' &&
    (state.macroShockQuartersLeft ?? 0) === 2
  ) {
    nextCompetitors = nextCompetitors.map((c) => {
      if (c.isAcquired) return c;
      const nextRev = Math.round(c.revenue * 1.18);
      const nextProd = clamp(c.productScore + 6, 10, 98);
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: Math.round(nextRev * 4 * (3 + nextProd / 25)),
        lastReaction: 'Ông lớn mới gia nhập đẩy mạnh cạnh tranh',
      };
    });
  }
  if (rivalSquadRaidOutcome) {
    const activeForRaid = nextCompetitors.filter((c) => !c.isAcquired);
    const raidLeaderId =
      activeForRaid.length > 0
        ? activeForRaid.reduce((best, cur) =>
            cur.revenue > best.revenue ? cur : best,
          ).id
        : null;
    if (raidLeaderId) {
      nextCompetitors = nextCompetitors.map((c) => {
        if (c.id !== raidLeaderId || c.isAcquired) return c;
        if (rivalSquadRaidOutcome === 'win') {
          const nextRev = Math.max(5_000, Math.round(c.revenue * 0.88));
          const nextProd = clamp(c.productScore - 3, 10, 99);
          const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
          return {
            ...c,
            revenue: nextRev,
            productScore: nextProd,
            valuation: nextVal,
            lastReaction: 'Mất nhóm nhân sự cốt lõi vào tay đối thủ',
          };
        }
        const nextRev = Math.round(c.revenue * 1.06);
        const nextVal = Math.round(nextRev * 4 * (3 + c.productScore / 25));
        return {
          ...c,
          revenue: nextRev,
          valuation: nextVal,
          lastReaction: 'Giữ chân đội ngũ và phản công truyền thông',
        };
      });
    }
  }
  if (auctionAcquiredRivalId) {
    nextCompetitors = nextCompetitors.map((c) =>
      c.id === auctionAcquiredRivalId
        ? {
            ...c,
            isAcquired: true,
            revenue: 0,
            lastReaction: 'Đã bị thâu tóm qua đấu giá M&A',
          }
        : c,
    );
  }
  if (auctionWinningRivalId) {
    nextCompetitors = nextCompetitors.map((c) => {
      if (c.id !== auctionWinningRivalId || c.isAcquired) return c;
      const nextRev = Math.round(c.revenue * 1.08);
      const nextProd = clamp(c.productScore + 3, 10, 99);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
        lastReaction: 'Thắng đấu giá tài sản/gói thầu chiến lược',
      };
    });
  }
  if (poachedCompetitorId) {
    nextCompetitors = nextCompetitors.map((c) => {
      if (c.id !== poachedCompetitorId || c.isAcquired) return c;
      const nextRev = Math.round(c.revenue * 1.15);
      const nextProd = clamp(c.productScore + 6, 10, 99);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
      };
    });
  }
  if (eff.rivalEffect) {
    const {
      target,
      revenueMultiplier = 1,
      productDelta = 0,
      reactionLabel,
    } = eff.rivalEffect;
    const activeForEffect = nextCompetitors.filter((c) => !c.isAcquired);
    const leaderId =
      target === 'leader' && activeForEffect.length > 0
        ? activeForEffect.reduce((max, cur) =>
            cur.valuation > max.valuation ? cur : max,
          ).id
        : null;
    nextCompetitors = nextCompetitors.map((c) => {
      if (c.isAcquired) return c;
      if (target === 'leader' && c.id !== leaderId) return c;
      const nextRev = Math.max(1_000, Math.round(c.revenue * revenueMultiplier));
      const nextProd = clamp(c.productScore + productDelta, 10, 99);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
        lastReaction: reactionLabel ?? c.lastReaction,
      };
    });
  }
  const advancedCompetitors = recalculateMarketShares(
    quarterRevenue,
    nextCompetitors,
  );

  const moralePressureNote = isBurnout
    ? null
    : morale <= 0
      ? `Tinh thần chạm đáy (0/100 · quý ${nextLowMoraleQuarters}/${MORALE_BURNOUT_STREAK_LIMIT}): doanh thu giảm -${Math.round((1 - moraleEfficiencyFactor) * 100)}%, cần "Chăm sóc đội ngũ" trước khi kiệt sức toàn diện`
      : morale < MORALE_CRITICAL_THRESHOLD
        ? moraleEfficiencyFactor < 1
          ? `Tinh thần nguy cấp (${morale}/100): hiệu suất giảm -${Math.round((1 - moraleEfficiencyFactor) * 100)}% doanh thu — nên dùng "Chăm sóc đội ngũ"`
          : `Tinh thần nguy cấp (${morale}/100): tăng tỷ lệ rời bỏ (churn) — nên dùng "Chăm sóc đội ngũ"`
        : null;

  const spamPressureNote =
    spamRevPenalty > 0
      ? `Đối thủ bắt bài chuỗi lặp (${maxCoreStreak + 1} quý): giảm -${Math.round(spamRevPenalty * 100)}% doanh thu — hãy xoay vòng chiến thuật`
      : null;

  const sentimentLabelMap: Record<MarketSentimentId, string> = {
    tech_wave: 'Sóng Công nghệ',
    capital_boom: 'Bùng nổ Vốn',
    macro_caution: 'Vĩ mô Thận trọng',
  };
  const sentimentShiftNote =
    eff.marketSentimentOverride &&
    eff.marketSentimentOverride !== state.marketSentiment
      ? `Thị trường chuyển pha: ${sentimentLabelMap[eff.marketSentimentOverride]}`
      : null;

  const regimeShiftNote =
    state.gameMode === 'standard' && state.quarter === 8
      ? `${MARKET_REGIME_CONFIG.efficiency_era.label}: ${MARKET_REGIME_CONFIG.efficiency_era.effectSummary}`
      : null;
  const macroShockNote = activeShock
    ? `${MACRO_SHOCK_CONFIG[activeShock].label}: ${MACRO_SHOCK_CONFIG[activeShock].effectSummary}`
    : null;

  const pressureNotes = [
    ...diminishingNotes,
    auctionNote,
    scalingTrap.note,
    burnEscalation.note,
    rivalPressure.note,
    spamPressureNote,
    sentimentShiftNote,
    regimeShiftNote,
    macroShockNote,
    moralePressureNote,
    ...baseCompoundRisk.notes,
  ].filter((note): note is string => Boolean(note));

  const snapshot: QuarterSnapshot = {
    quarter: state.quarter,
    cash: newCash,
    revenue: quarterRevenue,
    burnRate: totalQuarterBurn,
    netCashFlow,
    valuation: quarterValuation,
    productScore,
    users,
    morale,
    equity,
    actionsTaken: [...state.pendingActions],
    ...(gambleOutcomes.length > 0 ? { gambleOutcomes } : {}),
    ...(state.activeEvent.causalLink
      ? { causalLink: state.activeEvent.causalLink }
      : {}),
    ...(pressureNotes.length > 0 ? { pressureNotes } : {}),
    eventTitle: state.activeEvent.title,
    eventChoiceLabel: choice.label,
  };

  // Schedule deterministic follow-up consequences from risky actions or cash distress
  const nextConsequences: PendingConsequence[] = [
    ...(state.pendingConsequences ?? []),
  ];
  const queueConsequence = (item: PendingConsequence) => {
    if (!nextConsequences.some((c) => c.id === item.id)) {
      nextConsequences.push(item);
    }
  };

  for (const outcome of gambleOutcomes) {
    if (!outcome.success && state.difficulty !== 'hard') continue;
    if (
      outcome.actionId === 'regulatory_arbitrage' ||
      outcome.actionId === 'aggressive_data_monetization'
    ) {
      queueConsequence({
        id: 'consequence_regulatory_crackdown',
        triggerQuarter: state.quarter + 2,
        sourceQuarter: state.quarter,
        sourceLabel: outcome.actionTitle,
      });
    } else if (
      outcome.actionId === 'gray_hat_viral' ||
      outcome.actionId === 'founder_stunt_pr'
    ) {
      queueConsequence({
        id: 'consequence_viral_backlash',
        triggerQuarter: state.quarter + 2,
        sourceQuarter: state.quarter,
        sourceLabel: outcome.actionTitle,
      });
    } else if (outcome.success && outcome.actionId === 'all_in_ai_pivot') {
      queueConsequence({
        id: 'consequence_ai_breakthrough_reward',
        triggerQuarter: state.quarter + 2,
        sourceQuarter: state.quarter,
        sourceLabel: outcome.actionTitle,
      });
    }
  }

  if (baseCompoundRisk.shouldQueueTechDebtOutage) {
    queueConsequence({
      id: 'consequence_tech_debt_outage',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel: `Nợ kỹ thuật chạm ${baseCompoundRisk.nextTechDebt}/100`,
    });
  }

  if (baseCompoundRisk.shouldQueueLayoffExodus) {
    queueConsequence({
      id: 'consequence_layoff_exodus',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel: 'Sa thải sốc khi tinh thần đội ngũ yếu',
    });
  }

  const deepPocketRival = advancedCompetitors.find(
    (c) =>
      !c.isAcquired &&
      c.personality === 'deep_pocket' &&
      c.valuation >= quarterValuation * 2,
  );
  if (
    deepPocketRival &&
    newCash > 0 &&
    (newCash < totalQuarterBurn * 2.0 ||
      (state.difficulty === 'hard' && morale < 38)) &&
    state.quarter >= 5
  ) {
    queueConsequence({
      id: 'consequence_distressed_buyout',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel: `Thanh khoản/tinh thần yếu trước ${deepPocketRival.name}`,
      rivalId: deepPocketRival.id,
    });
  }

  const recentlyHadConsequence = (
    id: PendingConsequence['id'],
    titleSnippet: string,
  ) =>
    state.activeEvent?.id === id ||
    state.history.slice(-4).some((h) => h.eventTitle.includes(titleSnippet));

  const activeLeaderForConsequence = advancedCompetitors
    .filter((c) => !c.isAcquired)
    .sort((a, b) => b.revenue - a.revenue)[0];

  const recentSnapshots = state.history.slice(-3);
  const hasThreeQuarterRevStreak =
    recentSnapshots.length >= 3 &&
    quarterRevenue > recentSnapshots[2].revenue &&
    recentSnapshots[2].revenue > recentSnapshots[1].revenue &&
    recentSnapshots[1].revenue > recentSnapshots[0].revenue;

  if (
    activeLeaderForConsequence &&
    !recentlyHadConsequence('consequence_rival_counterstrike', 'phản công toàn diện') &&
    (rivalSquadRaidOutcome === 'win' ||
      (hasThreeQuarterRevStreak &&
        state.quarter >= 5 &&
        state.quarter <= 14))
  ) {
    queueConsequence({
      id: 'consequence_rival_counterstrike',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel:
        rivalSquadRaidOutcome === 'win'
          ? `Săn nhóm cốt lõi của ${activeLeaderForConsequence.name}`
          : 'Chuỗi tăng trưởng doanh thu 3 quý liên tiếp',
      rivalId: activeLeaderForConsequence.id,
    });
  }

  if (
    nextExecutives.length >= 2 &&
    state.quarter >= 3 &&
    !recentlyHadConsequence(
      'consequence_clevel_strategy_clash',
      'Xung đột Chiến lược Ban Điều hành',
    ) &&
    ((newCash > 0 && newCash < totalQuarterBurn * 2.2) ||
      baseCompoundRisk.nextTechDebt >= 35 ||
      nextExecutives.some((e) => e.loyalty < 55))
  ) {
    queueConsequence({
      id: 'consequence_clevel_strategy_clash',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel:
        baseCompoundRisk.nextTechDebt >= 35
          ? `Nợ kỹ thuật ${baseCompoundRisk.nextTechDebt}/100 gây bất đồng ưu tiên`
          : 'Áp lực thanh khoản & gắn kết Ban điều hành',
    });
  }

  if (
    activeLeaderForConsequence &&
    !recentlyHadConsequence(
      'consequence_tech_debt_credibility',
      'khai thác lỗ hổng ổn định',
    ) &&
    (debtSprintFailed ||
      (baseCompoundRisk.nextTechDebt >= 42 && state.quarter >= 4))
  ) {
    queueConsequence({
      id: 'consequence_tech_debt_credibility',
      triggerQuarter: state.quarter + 1,
      sourceQuarter: state.quarter,
      sourceLabel: debtSprintFailed
        ? 'Cắt góc kỹ thuật thất bại'
        : `Nợ kỹ thuật lên ${baseCompoundRisk.nextTechDebt}/100`,
      rivalId: activeLeaderForConsequence.id,
    });
  }

  const delta = {
    cash: newCash - state.cash,
    revenue: quarterRevenue - state.revenue,
    burnRate: totalQuarterBurn - state.lastQuarterBurn,
    valuation: quarterValuation - state.valuation,
    productScore: productScore - state.productScore,
    users: users - state.users,
    morale: morale - state.morale,
  };

  let nextPhase: GameState['phase'] = 'planning';
  let endgame: EndgameReport | null = null;
  let nextQuarter = state.quarter + 1;

  if (isBankrupt) {
    nextPhase = 'gameover';
    nextQuarter = state.quarter;
    endgame = {
      victory: false,
      failureReason: 'bankruptcy',
      failureSummary: `Công ty cạn kiệt tiền mặt (${formatCurrency(newCash)}) vào cuối Quý ${state.quarter} và buộc phải ngừng hoạt động.`,
      valuation: 0,
      founderPayout: 0,
      finalRevenue: quarterRevenue,
      annualizedRevenue: quarterRevenue * 4,
      revenueGrowthMultiple: Number((quarterRevenue / initialRevenue).toFixed(1)),
      quartersSurvived: state.quarter,
    };
  } else if (isBurnout) {
    nextPhase = 'gameover';
    nextQuarter = state.quarter;
    endgame = {
      victory: false,
      failureReason: 'burnout',
      failureSummary: `Tinh thần đội ngũ chạm đáy (0/100) suốt ${MORALE_BURNOUT_STREAK_LIMIT} quý liên tiếp đến cuối Quý ${state.quarter}. Nhân sự nòng cốt đồng loạt nghỉ việc.`,
      valuation: 0,
      founderPayout: 0,
      finalRevenue: quarterRevenue,
      annualizedRevenue: quarterRevenue * 4,
      revenueGrowthMultiple: Number((quarterRevenue / initialRevenue).toFixed(1)),
      quartersSurvived: state.quarter,
    };
  } else if (auctionExitTier === 'acquisition') {
    nextPhase = 'gameover';
    nextQuarter = state.quarter;
    const dealConsideration =
      acceptedDealAmount !== undefined
        ? acceptedDealAmount
        : Math.max(0, Math.round(quarterValuation * (auctionExitDiscount ?? 1)));
    endgame = evaluateForcedAcquisitionExit({
      dealAmount: dealConsideration,
      equity,
      fundingRounds: nextFundingRounds,
      finalRevenue: quarterRevenue,
      initialRevenue,
      quartersSurvived: state.quarter,
    });
  } else if (
    state.gameMode === 'standard' &&
    state.quarter >= MAX_QUARTERS
  ) {
    nextPhase = 'gameover';
    nextQuarter = MAX_QUARTERS;
    endgame = buildEndgameVictory(
      state,
      quarterRevenue,
      quarterValuation,
      equity,
      undefined,
      MAX_QUARTERS,
      nextFundingRounds,
      totalQuarterBurn,
      morale,
      productScore,
      baseCompoundRisk.nextTechDebt,
    );
  } else if (
    state.gameMode === 'endless' &&
    state.quarter >= MAX_ENDLESS_QUARTERS
  ) {
    nextPhase = 'gameover';
    nextQuarter = MAX_ENDLESS_QUARTERS;
    endgame = buildEndgameVictory(
      state,
      quarterRevenue,
      quarterValuation,
      equity,
      undefined,
      MAX_ENDLESS_QUARTERS,
      nextFundingRounds,
      totalQuarterBurn,
      morale,
      productScore,
      baseCompoundRisk.nextTechDebt,
    );
  }

  const nextMacroCycle = getMacroCycleForQuarter(nextQuarter, state.gameMode);
  const nextMarketRegime = getMarketRegimeForQuarter(nextQuarter);

  let nextActiveMacroShock: MacroShockId | null =
    state.activeMacroShock ?? null;
  let nextMacroShockQuartersLeft = state.macroShockQuartersLeft ?? 0;
  let nextLastMacroShock: MacroShockId | null = state.lastMacroShock ?? null;
  let nextMacroShocksTriggered = state.macroShocksTriggered ?? 0;

  if (nextPhase !== 'planning' || state.gameMode !== 'standard') {
    nextActiveMacroShock = null;
    nextMacroShockQuartersLeft = 0;
  } else if (nextMacroShockQuartersLeft > 1) {
    nextMacroShockQuartersLeft -= 1;
  } else if (nextMacroShockQuartersLeft === 1) {
    nextActiveMacroShock = null;
    nextMacroShockQuartersLeft = 0;
  } else if (
    nextQuarter >= 4 &&
    nextQuarter <= 15 &&
    nextMacroShocksTriggered < 3
  ) {
    const triggerChance = state.difficulty === 'hard' ? 0.22 : 0.18;
    if (rng() < triggerChance) {
      const candidates: MacroShockId[] = (
        ['recession', 'credit_crunch', 'big_rival_entry'] as MacroShockId[]
      ).filter((s) => s !== nextLastMacroShock);
      const picked = candidates[Math.floor(rng() * candidates.length)];
      nextActiveMacroShock = picked;
      nextLastMacroShock = picked;
      nextMacroShockQuartersLeft = 2;
      nextMacroShocksTriggered += 1;
    }
  }

  return {
    ...state,
    quarter: nextQuarter,
    macroCycle: nextMacroCycle,
    marketRegime: nextMarketRegime,
    activeMacroShock: nextActiveMacroShock,
    macroShockQuartersLeft: nextMacroShockQuartersLeft,
    lastMacroShock: nextLastMacroShock,
    macroShocksTriggered: nextMacroShocksTriggered,
    phase: nextPhase,
    rngStep: state.rngStep + 1,
    replayLog: [
      ...state.replayLog,
      {
        type: 'quarter_turn',
        actions: [...state.pendingActions] as [ActionId, ActionId],
        eventChoiceId: choiceId,
        ...(state.pendingTermSheet ? { termSheet: state.pendingTermSheet } : {}),
      },
    ],
    cash: newCash,
    revenue: quarterRevenue,
    baseBurnRate,
    lastQuarterBurn: totalQuarterBurn,
    valuation: quarterValuation,
    valuationMultiplierBonus,
    productScore,
    techDebt: baseCompoundRisk.nextTechDebt,
    users,
    arpu,
    morale,
    lowMoraleQuarters: nextLowMoraleQuarters,
    equity,
    fundingRound,
    fundingRounds: nextFundingRounds,
    pendingTermSheet: null,
    competitors: advancedCompetitors,
    executives: nextExecutives,
    executivePool: nextExecutivePool,
    marketSentiment: sentiment,
    pendingConsequences: nextConsequences,
    quarterlyWildcardActions: pickQuarterlyWildcards(state.industry, 3, rng),
    predatoryPricingQuarters,
    activeEvent: null,
    pendingActions: null,
    actionStreaks: Object.fromEntries(
      state.pendingActions.map((id) => [
        id,
        (state.actionStreaks?.[id] ?? 0) + 1,
      ]),
    ) as Partial<Record<ActionId, number>>,
    history: [...state.history, snapshot],
    lastQuarterDelta: delta,
    endgame,
  };
}

export function replayGameRun(params: {
  industry: IndustryId;
  gameMode: GameMode;
  difficulty?: DifficultyLevel;
  seed: string;
  marketSentiment: MarketSentimentId | null;
  newsSnapshot?: MarketNewsSnapshot | null;
  challengeDate?: string | null;
  commands: ReplayCommand[];
  resolveMpAuction?: (auctionId: string) => {
    role: 'winner' | 'acquired_target';
    amount: number;
    title: string;
    type: 'strategic_contract' | 'player_takeover';
  } | null;
}): GameState {
  let state = createInitialState(params.industry, params.gameMode, {
    seed: params.seed,
    marketSentiment: params.marketSentiment,
    newsSnapshot: params.newsSnapshot ?? null,
    challengeDate: params.challengeDate ?? null,
    difficulty: params.difficulty,
  });
  const appliedMpAuctionIds = new Set<string>();

  for (const cmd of params.commands) {
    if (state.phase === 'gameover') {
      throw new Error('Chuỗi lệnh vượt quá thời điểm kết thúc ván chơi.');
    }

    switch (cmd.type) {
      case 'hire_executive':
        state = hireExecutive(state, cmd.executiveId);
        break;
      case 'retain_executive':
        state = retainExecutive(state, cmd.executiveId);
        break;
      case 'fire_executive':
        state = fireExecutive(state, cmd.executiveId);
        break;
      case 'hire_department':
        state = hireDepartmentStaff(state, cmd.department);
        break;
      case 'fire_department':
        state = fireDepartmentStaff(state, cmd.department);
        break;
      case 'acquire_competitor':
        state = acquireCompetitor(state, cmd.competitorId);
        break;
      case 'execute_ipo':
        state = executeActiveIpo(
          state,
          cmd.strategy,
          cmd.continueEndless,
          cmd.companyName,
          cmd.offering,
        );
        break;
      case 'quarter_turn':
        state = submitQuarterActions(state, cmd.actions, undefined, cmd.termSheet);
        state = resolveQuarterEvent(state, cmd.eventChoiceId);
        break;
      case 'mp_auction_outcome': {
        if (!params.resolveMpAuction) {
          throw new Error(
            'Lệnh đấu giá Multiplayer không hợp lệ trong chế độ chơi đơn.',
          );
        }
        if (!cmd.auctionId || typeof cmd.auctionId !== 'string') {
          throw new Error('Thiếu mã phiên đấu giá Multiplayer hợp lệ.');
        }
        if (appliedMpAuctionIds.has(cmd.auctionId)) {
          throw new Error(
            'Phiên đấu giá Multiplayer không thể áp dụng lặp lại.',
          );
        }
        const resolved = params.resolveMpAuction(cmd.auctionId);
        if (!resolved) {
          throw new Error(
            'Không tìm thấy giao dịch đấu giá hợp lệ trên server.',
          );
        }
        appliedMpAuctionIds.add(cmd.auctionId);
        state = applyMultiplayerAuctionOutcome(state, resolved);
        break;
      }
    }
  }

  return state;
}

export function formatCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 999_950) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}K`;
  }
  return `${sign}$${Math.round(abs)}`;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return String(Math.round(value));
}
