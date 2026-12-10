import { ACTION_DEFINITIONS, getAvailableActions } from './actions';
import {
  FUNDING_ROUNDS,
  INDUSTRIES,
  INITIAL_COMPETITORS_BY_INDUSTRY,
  MACRO_CYCLE_CONFIG,
  MAX_ENDLESS_QUARTERS,
  MAX_QUARTERS,
  MAX_VALUATION,
  MIN_BASE_BURN_RATE,
} from './constants';
import { pickMarketEvent } from './events';
import type {
  ActionId,
  Competitor,
  EndgameReport,
  ExitTier,
  GameMode,
  GameState,
  IndustryId,
  IpoStrategy,
  MacroCycle,
  QuarterSnapshot,
} from './types';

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

export function computeCompanyValuation(
  quarterlyRevenue: number,
  initialRevenue: number,
  productScore: number,
  valuationMultiplierBonus = 0,
  macroValuationBonus = 0,
): number {
  const baseline = Math.max(1, initialRevenue);
  const revenueGrowthMultiple = quarterlyRevenue / baseline;
  const annualizedRevenue = quarterlyRevenue * 4;
  const qualityBonus = productScore / 25;
  const growthBonus = Math.min(6, Math.max(1, revenueGrowthMultiple / 4));
  const totalMultiple = Math.max(
    1,
    3 + qualityBonus + growthBonus + valuationMultiplierBonus + macroValuationBonus,
  );
  return clamp(Math.round(annualizedRevenue * totalMultiple), 0, MAX_VALUATION);
}

export function calculateRunwayMonths(
  cash: number,
  revenue: number,
  burnRate: number,
): number {
  if (cash <= 0) return 0;
  const netBurnPerQuarter = burnRate - revenue;
  if (netBurnPerQuarter <= 0) return Infinity;
  const monthlyNetBurn = netBurnPerQuarter / 3;
  return Math.max(0, cash / monthlyNetBurn);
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
  const annualizedRevenue = state.revenue * 4;
  const isCashflowPositiveOrMature =
    state.revenue >= state.lastQuarterBurn || state.quarter >= 6;
  return (
    annualizedRevenue >= 2_000_000 &&
    state.productScore >= 70 &&
    state.valuation >= 15_000_000 &&
    isCashflowPositiveOrMature
  );
}

export function createInitialState(
  industry: IndustryId = 'saas_ai',
  gameMode: GameMode = 'standard',
): GameState {
  const config = INDUSTRIES[industry] ?? INDUSTRIES.saas_ai;
  const macroCycle = getMacroCycleForQuarter(1, gameMode);
  const macroCfg = MACRO_CYCLE_CONFIG[macroCycle];

  const initialRevenue = computeQuarterlyRevenue(
    config.initialUsers,
    config.initialProductScore,
    config.initialArpu,
    config.revenueBias,
    macroCfg.revenueMultiplier,
  );
  const initialBurn = Math.round(config.initialBaseBurnRate * config.burnBias);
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
    macroCycle,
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
    users: config.initialUsers,
    arpu: config.initialArpu,
    morale: config.initialMorale,
    equity: 100,
    fundingRound: 0,
    competitors,
    hasIpoed: false,
    ipoTicker: null,
    activeEvent: null,
    pendingActions: null,
    seenEventIds: [],
    history: [baselineSnapshot],
    lastQuarterDelta: null,
    endgame: null,
  };
}

export function acquireCompetitor(
  state: GameState,
  competitorId: string,
): GameState {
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
  const addedUsers = Math.max(
    25,
    Math.round((target.revenue * 0.55) / Math.max(50, state.arpu)),
  );
  const newUsers = state.users + addedUsers;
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
  const newValuation = computeCompanyValuation(
    newRevenue,
    initialRevenue,
    state.productScore,
    newBonus,
    macroCfg.valuationBonus,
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
  };
}

export function executeActiveIpo(
  state: GameState,
  strategy: IpoStrategy,
  continueEndless: boolean,
  companyName: string,
): GameState {
  if (!isEligibleForIpo(state)) {
    throw new Error('Công ty chưa đủ điều kiện niêm yết IPO.');
  }

  const ticker = generateStockTicker(companyName);
  const isAmbitious = strategy === 'ambitious';
  const cashRaiseRatio = isAmbitious ? 0.28 : 0.15;
  const equityDilution = isAmbitious ? 14 : 10;
  const multDelta = isAmbitious
    ? state.productScore >= 80
      ? 1.8
      : -0.4
    : 0.8;

  const ipoCashRaise = Math.round(state.valuation * cashRaiseRatio);
  const newCash = state.cash + ipoCashRaise;
  const newEquity = clamp(Number((state.equity - equityDilution).toFixed(2)), 1, 100);
  const newBonus = clamp(
    Number((state.valuationMultiplierBonus + multDelta).toFixed(2)),
    -1,
    5,
  );

  const initialRevenue = state.history[0]?.revenue || state.revenue || 1;
  const macroCfg = MACRO_CYCLE_CONFIG[state.macroCycle];
  const newValuation = computeCompanyValuation(
    state.revenue,
    initialRevenue,
    state.productScore,
    newBonus,
    macroCfg.valuationBonus,
  );

  if (!continueEndless) {
    const founderPayout = Math.round(newValuation * (newEquity / 100));
    const revenueGrowthMultiple = Number(
      (state.revenue / Math.max(1, initialRevenue)).toFixed(1),
    );
    return {
      ...state,
      phase: 'gameover',
      cash: newCash,
      equity: newEquity,
      valuation: newValuation,
      valuationMultiplierBonus: newBonus,
      hasIpoed: true,
      ipoTicker: ticker,
      endgame: {
        victory: true,
        exitTier: 'ipo',
        exitTitle: `IPO (${ticker}) — Niêm yết đại chúng thành công`,
        exitSummary: `Công ty đã rung chuông niêm yết mã ${ticker} với chiến lược ${
          isAmbitious ? 'Định giá tham vọng' : 'Định giá thận trọng'
        }, huy động thêm ${formatCurrency(ipoCashRaise)}!`,
        valuation: newValuation,
        founderPayout,
        finalRevenue: state.revenue,
        annualizedRevenue: state.revenue * 4,
        revenueGrowthMultiple,
        quartersSurvived: Math.max(1, state.history.filter((h) => h.quarter > 0).length),
      },
    };
  }

  const nextMacro = getMacroCycleForQuarter(state.quarter, 'endless');
  return {
    ...state,
    gameMode: 'endless',
    maxQuarters: MAX_ENDLESS_QUARTERS,
    macroCycle: nextMacro,
    cash: newCash,
    equity: newEquity,
    valuation: newValuation,
    valuationMultiplierBonus: newBonus,
    hasIpoed: true,
    ipoTicker: ticker,
  };
}

export function submitQuarterActions(
  state: GameState,
  actionIds: [ActionId, ActionId],
  rng: () => number = Math.random,
): GameState {
  if (state.phase !== 'planning') {
    throw new Error('Chỉ có thể chốt quyết định khi đang ở giai đoạn lập kế hoạch.');
  }
  if (actionIds[0] === actionIds[1]) {
    throw new Error('Vui lòng chọn 2 quyết định khác nhau trong cùng một quý.');
  }

  const availability = getAvailableActions(state);
  for (const id of actionIds) {
    const item = availability.find((a) => a.definition.id === id);
    if (!item || !item.available) {
      throw new Error(item?.reason ?? `Hành động ${id} không khả dụng.`);
    }
  }

  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const { event, nextSeenIds } = pickMarketEvent(
    state.seenEventIds,
    industryConfig.preferredEventCategories,
    rng,
    {
      quarter: state.quarter,
      lastQuarterBurn: state.lastQuarterBurn,
      valuation: state.valuation,
    },
  );

  return {
    ...state,
    phase: 'event',
    activeEvent: event,
    pendingActions: actionIds,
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
): EndgameReport {
  const initialRevenue = state.history[0]?.revenue || 1;
  const revenueGrowthMultiple = Number((finalRevenue / initialRevenue).toFixed(1));
  const annualizedRevenue = finalRevenue * 4;
  const founderPayout = Math.round(valuation * (equity / 100));

  let exitTier: ExitTier = forcedTier ?? 'sme';
  let exitTitle = 'SME — Công ty vừa và nhỏ bền vững';
  let exitSummary =
    'Startup của bạn sống sót qua sóng gió, tạo dòng tiền ổn định và vận hành độc lập sinh lời.';

  if (
    exitTier === 'ipo' ||
    (!forcedTier && valuation >= 20_000_000 && finalRevenue >= 500_000)
  ) {
    exitTier = 'ipo';
    exitTitle = 'IPO — Niêm yết đại chúng thành công';
    exitSummary =
      'Doanh thu bùng nổ cùng chất lượng sản phẩm vượt trội đưa công ty lên sàn chứng khoán với định giá hàng chục triệu USD!';
  } else if (exitTier === 'acquisition' || (!forcedTier && valuation >= 5_000_000)) {
    exitTier = 'acquisition';
    exitTitle = 'M&A — Thương vụ bán lại giá trị cao';
    exitSummary =
      'Một tập đoàn công nghệ lớn đã thâu tóm startup của bạn, mang lại khoản thoái vốn hấp dẫn cho nhà sáng lập.';
  }

  return {
    victory: true,
    exitTier,
    exitTitle,
    exitSummary,
    valuation,
    founderPayout,
    finalRevenue,
    annualizedRevenue,
    revenueGrowthMultiple,
    quartersSurvived: quartersSurvived ?? state.maxQuarters,
  };
}

function advanceCompetitors(
  competitors: Competitor[],
  macroCycle: MacroCycle,
  hitLeader: boolean,
): Competitor[] {
  const active = competitors.filter((c) => !c.isAcquired);
  const leaderId =
    active.length > 0
      ? active.reduce((best, c) => (c.revenue > best.revenue ? c : best)).id
      : null;

  const baseGrowth =
    macroCycle === 'boom' ? 1.1 : macroCycle === 'recession' ? 1.01 : 1.06;

  return competitors.map((c) => {
    if (c.isAcquired) return c;
    if (hitLeader && c.id === leaderId) {
      const nextRev = Math.max(5_000, Math.round(c.revenue * 0.85));
      const nextProd = clamp(c.productScore - 4, 10, 98);
      const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
      return {
        ...c,
        revenue: nextRev,
        productScore: nextProd,
        valuation: nextVal,
      };
    }

    const nextRev = Math.round(c.revenue * baseGrowth);
    const nextProd = clamp(c.productScore + 2, 10, 98);
    const nextVal = Math.round(nextRev * 4 * (3 + nextProd / 25));
    return {
      ...c,
      revenue: nextRev,
      productScore: nextProd,
      valuation: nextVal,
    };
  });
}

export function resolveQuarterEvent(state: GameState, choiceId: string): GameState {
  if (state.phase !== 'event' || !state.activeEvent || !state.pendingActions) {
    throw new Error('Không có sự kiện thị trường đang chờ xử lý.');
  }

  const choice = state.activeEvent.choices.find((c) => c.id === choiceId);
  if (!choice) {
    throw new Error('Lựa chọn sự kiện không hợp lệ.');
  }

  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const macroCfg = MACRO_CYCLE_CONFIG[state.macroCycle];

  let cash = state.cash;
  let baseBurnRate = state.baseBurnRate;
  let productScore = state.productScore;
  let users = state.users;
  let arpu = state.arpu;
  let morale = state.morale;
  let equity = state.equity;
  let fundingRound = state.fundingRound;
  let valuationMultiplierBonus = state.valuationMultiplierBonus;
  let oneTimeActionCost = 0;
  let hitLeader = false;

  for (const actionId of state.pendingActions) {
    const def = ACTION_DEFINITIONS[actionId];
    oneTimeActionCost += def.oneTimeCost;

    switch (actionId) {
      case 'product_sprint':
        productScore += 10;
        baseBurnRate += 2_000;
        morale -= 4;
        break;
      case 'growth_campaign':
        users = Math.round(users * 1.25) + 45;
        morale -= 2;
        break;
      case 'ops_optimization':
        baseBurnRate = Math.round(baseBurnRate * 0.85);
        morale -= 3;
        break;
      case 'team_culture':
        morale += 14;
        productScore += 2;
        break;
      case 'b2b_sales':
        arpu = Math.round(arpu * 1.12);
        users += 25;
        morale -= 3;
        break;
      case 'competitive_strike':
        hitLeader = true;
        users = Math.round(users * 1.08);
        morale -= 5;
        break;
      case 'fundraise': {
        const round = FUNDING_ROUNDS[fundingRound];
        if (round) {
          cash += round.cashGain;
          equity = clamp(equity - round.equityDilution, 1, 100);
          baseBurnRate += round.baseBurnIncrease;
          morale += round.moraleBonus;
          valuationMultiplierBonus += round.valuationMultiplierBonus;
          fundingRound += 1;
        }
        break;
      }
    }
  }

  // Competitive pressure: strong active rivals slightly dampen organic user growth
  const activeRivals = (state.competitors ?? []).filter((c) => !c.isAcquired);
  const maxRivalScore =
    activeRivals.length > 0
      ? Math.max(...activeRivals.map((c) => c.productScore))
      : 0;
  const rivalDrag =
    maxRivalScore > productScore ? (maxRivalScore - productScore) * 0.001 : 0;

  const organicRate =
    (productScore - 35) * 0.003 + (morale - 50) * 0.0015 - rivalDrag;
  users = Math.round(users * (1 + organicRate));

  const eff = choice.effect;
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
  if (
    eff.crashIfLowProduct &&
    productScore < eff.crashIfLowProduct.threshold
  ) {
    users = Math.round(users * eff.crashIfLowProduct.usersMultiplier);
    morale += eff.crashIfLowProduct.moraleDelta;
    if (eff.crashIfLowProduct.productDelta) {
      productScore += eff.crashIfLowProduct.productDelta;
    }
    effectiveRevenueMultiplier = 1;
  } else if (eff.usersMultiplier) {
    users = Math.round(users * eff.usersMultiplier);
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

  let quarterRevenue = computeQuarterlyRevenue(
    users,
    productScore,
    arpu,
    industryConfig.revenueBias,
    macroCfg.revenueMultiplier,
  );
  if (effectiveRevenueMultiplier !== 1) {
    quarterRevenue = Math.round(quarterRevenue * effectiveRevenueMultiplier);
  }

  const totalQuarterBurn = Math.max(
    0,
    Math.round(baseBurnRate * industryConfig.burnBias) +
      oneTimeActionCost +
      (eff.burnDelta ?? 0),
  );

  const newCash = cash + quarterRevenue - totalQuarterBurn;
  const netCashFlow = newCash - state.cash;

  const initialRevenue = state.history[0]?.revenue || quarterRevenue || 1;
  const isBankrupt = newCash <= 0;
  const isBurnout = !isBankrupt && morale <= 0;
  const quarterValuation =
    isBankrupt || isBurnout
      ? 0
      : computeCompanyValuation(
          quarterRevenue,
          initialRevenue,
          productScore,
          valuationMultiplierBonus,
          macroCfg.valuationBonus,
        );

  const advancedCompetitors = recalculateMarketShares(
    quarterRevenue,
    advanceCompetitors(state.competitors ?? [], state.macroCycle, hitLeader),
  );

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
    eventTitle: state.activeEvent.title,
    eventChoiceLabel: choice.label,
  };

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
      failureSummary: `Tinh thần đội ngũ chạm đáy (0/100) vào cuối Quý ${state.quarter}. Nhân sự nòng cốt đồng loạt nghỉ việc.`,
      valuation: 0,
      founderPayout: 0,
      finalRevenue: quarterRevenue,
      annualizedRevenue: quarterRevenue * 4,
      revenueGrowthMultiple: Number((quarterRevenue / initialRevenue).toFixed(1)),
      quartersSurvived: state.quarter,
    };
  } else if (eff.immediateExitTier === 'acquisition') {
    nextPhase = 'gameover';
    nextQuarter = state.quarter;
    endgame = buildEndgameVictory(
      state,
      quarterRevenue,
      quarterValuation,
      equity,
      'acquisition',
      state.quarter,
    );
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
    );
  }

  const nextMacroCycle = getMacroCycleForQuarter(nextQuarter, state.gameMode);

  return {
    ...state,
    quarter: nextQuarter,
    macroCycle: nextMacroCycle,
    phase: nextPhase,
    cash: newCash,
    revenue: quarterRevenue,
    baseBurnRate,
    lastQuarterBurn: totalQuarterBurn,
    valuation: quarterValuation,
    valuationMultiplierBonus,
    productScore,
    users,
    arpu,
    morale,
    equity,
    fundingRound,
    competitors: advancedCompetitors,
    activeEvent: null,
    pendingActions: null,
    history: [...state.history, snapshot],
    lastQuarterDelta: delta,
    endgame,
  };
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
