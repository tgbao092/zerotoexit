import { ACTION_DEFINITIONS, getAvailableActions } from './actions';
import {
  FUNDING_ROUNDS,
  INITIAL_CONFIG,
  MAX_QUARTERS,
  MIN_BASE_BURN_RATE,
} from './constants';
import { pickMarketEvent } from './events';
import type {
  ActionId,
  EndgameReport,
  ExitTier,
  GameState,
  QuarterSnapshot,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeQuarterlyRevenue(
  users: number,
  productScore: number,
  arpu: number,
): number {
  const qualityMultiplier = 0.5 + productScore / 100;
  return Math.max(0, Math.round(users * arpu * qualityMultiplier));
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

export function createInitialState(): GameState {
  const initialRevenue = computeQuarterlyRevenue(
    INITIAL_CONFIG.users,
    INITIAL_CONFIG.productScore,
    INITIAL_CONFIG.arpu,
  );

  const baselineSnapshot: QuarterSnapshot = {
    quarter: 0,
    cash: INITIAL_CONFIG.cash,
    revenue: initialRevenue,
    burnRate: INITIAL_CONFIG.baseBurnRate,
    netCashFlow: initialRevenue - INITIAL_CONFIG.baseBurnRate,
    productScore: INITIAL_CONFIG.productScore,
    users: INITIAL_CONFIG.users,
    morale: INITIAL_CONFIG.morale,
    equity: INITIAL_CONFIG.equity,
    actionsTaken: [],
    eventTitle: 'Khởi tạo Startup (Pre-seed)',
    eventChoiceLabel: 'Chính thức vận hành từ Quý 1',
  };

  return {
    quarter: 1,
    maxQuarters: MAX_QUARTERS,
    phase: 'planning',
    cash: INITIAL_CONFIG.cash,
    revenue: initialRevenue,
    baseBurnRate: INITIAL_CONFIG.baseBurnRate,
    lastQuarterBurn: INITIAL_CONFIG.baseBurnRate,
    productScore: INITIAL_CONFIG.productScore,
    users: INITIAL_CONFIG.users,
    arpu: INITIAL_CONFIG.arpu,
    morale: INITIAL_CONFIG.morale,
    equity: INITIAL_CONFIG.equity,
    fundingRound: 0,
    activeEvent: null,
    pendingActions: null,
    seenEventIds: [],
    history: [baselineSnapshot],
    lastQuarterDelta: null,
    endgame: null,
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

  const { event, nextSeenIds } = pickMarketEvent(state.seenEventIds, rng);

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
  productScore: number,
  equity: number,
): EndgameReport {
  const initialRevenue = state.history[0]?.revenue || 1;
  const revenueGrowthMultiple = Number((finalRevenue / initialRevenue).toFixed(1));
  const annualizedRevenue = finalRevenue * 4;

  // Valuation multiple scales with ARR growth momentum and product quality
  const qualityBonus = productScore / 25; // up to +4x
  const growthBonus = Math.min(6, Math.max(1, revenueGrowthMultiple / 4));
  const valuationMultiple = 3 + qualityBonus + growthBonus;
  const valuation = Math.round(annualizedRevenue * valuationMultiple);
  const founderPayout = Math.round(valuation * (equity / 100));

  let exitTier: ExitTier = 'sme';
  let exitTitle = 'SME — Công ty vừa và nhỏ bền vững';
  let exitSummary =
    'Startup của bạn sống sót qua 16 quý sóng gió, tạo dòng tiền ổn định và vận hành độc lập sinh lời.';

  if (valuation >= 20_000_000 && finalRevenue >= 500_000) {
    exitTier = 'ipo';
    exitTitle = 'IPO — Niêm yết đại chúng thành công';
    exitSummary =
      'Doanh thu bùng nổ cùng chất lượng sản phẩm vượt trội đưa công ty lên sàn chứng khoán với định giá hàng chục triệu USD!';
  } else if (valuation >= 5_000_000) {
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
    quartersSurvived: state.maxQuarters,
  };
}

export function resolveQuarterEvent(state: GameState, choiceId: string): GameState {
  if (state.phase !== 'event' || !state.activeEvent || !state.pendingActions) {
    throw new Error('Không có sự kiện thị trường đang chờ xử lý.');
  }

  const choice = state.activeEvent.choices.find((c) => c.id === choiceId);
  if (!choice) {
    throw new Error('Lựa chọn sự kiện không hợp lệ.');
  }

  let cash = state.cash;
  let baseBurnRate = state.baseBurnRate;
  let productScore = state.productScore;
  let users = state.users;
  let arpu = state.arpu;
  let morale = state.morale;
  let equity = state.equity;
  let fundingRound = state.fundingRound;
  let oneTimeActionCost = 0;

  // 1. Apply the 2 chosen quarterly actions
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
      case 'fundraise': {
        const round = FUNDING_ROUNDS[fundingRound];
        if (round) {
          cash += round.cashGain;
          equity = Math.max(1, equity - round.equityDilution);
          baseBurnRate += round.baseBurnIncrease;
          morale += round.moraleBonus;
          fundingRound += 1;
        }
        break;
      }
    }
  }

  // 2. Apply organic user growth / churn based on product quality & team morale
  const organicRate = (productScore - 35) * 0.003 + (morale - 50) * 0.0015;
  users = Math.round(users * (1 + organicRate));

  // 3. Apply market event choice effects
  const eff = choice.effect;
  if (eff.cashDelta) cash += eff.cashDelta;
  if (eff.baseBurnDelta) baseBurnRate += eff.baseBurnDelta;
  if (eff.productDelta) productScore += eff.productDelta;
  if (eff.usersMultiplier) users = Math.round(users * eff.usersMultiplier);
  if (eff.usersDelta) users += eff.usersDelta;
  if (eff.moraleDelta) morale += eff.moraleDelta;
  if (eff.arpuMultiplier) arpu = Math.round(arpu * eff.arpuMultiplier);

  // Clamp bounded metrics
  baseBurnRate = Math.max(MIN_BASE_BURN_RATE, baseBurnRate);
  productScore = clamp(Math.round(productScore), 0, 100);
  morale = clamp(Math.round(morale), 0, 100);
  users = Math.max(0, users);

  // 4. Compute final quarterly revenue, burn rate, and cashflow
  let quarterRevenue = computeQuarterlyRevenue(users, productScore, arpu);
  if (eff.revenueMultiplier) {
    quarterRevenue = Math.round(quarterRevenue * eff.revenueMultiplier);
  }

  const totalQuarterBurn = Math.max(
    0,
    baseBurnRate + oneTimeActionCost + (eff.burnDelta ?? 0),
  );

  // Core requirement: Cash mới = Cash cũ + Revenue - Burn Rate
  const newCash = cash + quarterRevenue - totalQuarterBurn;
  const netCashFlow = newCash - state.cash;

  const snapshot: QuarterSnapshot = {
    quarter: state.quarter,
    cash: newCash,
    revenue: quarterRevenue,
    burnRate: totalQuarterBurn,
    netCashFlow,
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
    productScore: productScore - state.productScore,
    users: users - state.users,
    morale: morale - state.morale,
  };

  // 5. Evaluate loss / victory conditions
  let nextPhase: GameState['phase'] = 'planning';
  let endgame: EndgameReport | null = null;
  let nextQuarter = state.quarter + 1;

  if (newCash <= 0) {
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
      revenueGrowthMultiple: Number(
        (quarterRevenue / (state.history[0]?.revenue || 1)).toFixed(1),
      ),
      quartersSurvived: state.quarter,
    };
  } else if (morale <= 0) {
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
      revenueGrowthMultiple: Number(
        (quarterRevenue / (state.history[0]?.revenue || 1)).toFixed(1),
      ),
      quartersSurvived: state.quarter,
    };
  } else if (state.quarter >= state.maxQuarters) {
    nextPhase = 'gameover';
    nextQuarter = state.maxQuarters;
    endgame = buildEndgameVictory(state, quarterRevenue, productScore, equity);
  }

  return {
    ...state,
    quarter: nextQuarter,
    phase: nextPhase,
    cash: newCash,
    revenue: quarterRevenue,
    baseBurnRate,
    lastQuarterBurn: totalQuarterBurn,
    productScore,
    users,
    arpu,
    morale,
    equity,
    fundingRound,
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
  if (abs >= 1_000_000) {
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
