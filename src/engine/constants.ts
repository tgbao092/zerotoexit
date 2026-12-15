import { DIFFICULTY_CONFIG, IPO_THRESHOLDS } from './difficulty.js';
import type {
  Competitor,
  CompetitorPersonality,
  DepartmentHeadcount,
  DepartmentId,
  Executive,
  FundingRoundConfig,
  GameState,
  IndustryConfig,
  IndustryId,
  MacroCycle,
  MacroShockId,
  MarketRegimeId,
  MarketSentimentId,
  TermSheetType,
} from './types.js';

export const MAX_QUARTERS = 16;
export const MAX_ENDLESS_QUARTERS = 1000;
export const MIN_BASE_BURN_RATE = 22_000;
export const MAX_VALUATION = 1_000_000_000_000;

export const DEPARTMENT_CONFIG: Record<
  DepartmentId,
  {
    id: DepartmentId;
    label: string;
    quarterlySalary: number;
    hiringFee: number;
    severance: number;
    maxHeadcount: number;
    summary: string;
  }
> = {
  engineers: {
    id: 'engineers',
    label: 'Kỹ sư (R&D)',
    quarterlySalary: 3_500,
    hiringFee: 4_000,
    severance: 2_500,
    maxHeadcount: 15,
    summary: '+SP khi R&D · giảm nợ kỹ thuật khi ≥ 5',
  },
  sales: {
    id: 'sales',
    label: 'Kinh doanh (Sales)',
    quarterlySalary: 3_000,
    hiringFee: 3_500,
    severance: 2_000,
    maxHeadcount: 15,
    summary: '-3% CAC/người · tăng hiệu quả Sales B2B',
  },
  ops: {
    id: 'ops',
    label: 'Vận hành (Ops)',
    quarterlySalary: 2_500,
    hiringFee: 3_000,
    severance: 1_800,
    maxHeadcount: 15,
    summary: '-3.5% chi phí biến đổi/người · ổn định tinh thần',
  },
};

export function computeDepartmentPayroll(
  departments: DepartmentHeadcount,
): number {
  return (
    Math.max(0, departments.engineers) *
      DEPARTMENT_CONFIG.engineers.quarterlySalary +
    Math.max(0, departments.sales) * DEPARTMENT_CONFIG.sales.quarterlySalary +
    Math.max(0, departments.ops) * DEPARTMENT_CONFIG.ops.quarterlySalary
  );
}

export { IPO_THRESHOLDS };

export const MACRO_CYCLE_CONFIG: Record<
  MacroCycle,
  {
    label: string;
    revenueMultiplier: number;
    valuationBonus: number;
    badgeClass: string;
  }
> = {
  boom: {
    label: 'Bùng nổ (Boom)',
    revenueMultiplier: 1.12,
    valuationBonus: 0.8,
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  normal: {
    label: 'Ổn định (Normal)',
    revenueMultiplier: 1.0,
    valuationBonus: 0,
    badgeClass: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  },
  recession: {
    label: 'Suy thoái (Recession)',
    revenueMultiplier: 0.88,
    valuationBonus: -0.7,
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
};

export const MACRO_SHOCK_CONFIG: Record<
  MacroShockId,
  {
    label: string;
    shortLabel: string;
    effectSummary: string;
  }
> = {
  recession: {
    label: 'Sốc suy thoái vĩ mô',
    shortLabel: 'Suy thoái',
    effectSummary: 'Doanh thu quý bị nén và bội số định giá siết chặt.',
  },
  credit_crunch: {
    label: 'Thắt chặt tín dụng',
    shortLabel: 'Siết vốn',
    effectSummary: 'Gọi vốn bị chiết khấu, pha loãng cao hơn và chi phí vốn tăng.',
  },
  big_rival_entry: {
    label: 'Ông lớn gia nhập thị trường',
    shortLabel: 'Đối thủ lớn',
    effectSummary: 'Churn tăng và áp lực giá mạnh trừ khi chủ động phản công hoặc bán B2B.',
  },
};

export const MARKET_REGIME_CONFIG: Record<
  MarketRegimeId,
  {
    label: string;
    shortLabel: string;
    effectSummary: string;
  }
> = {
  growth_era: {
    label: 'Kỷ nguyên Tăng trưởng (Q1–Q7)',
    shortLabel: 'Pha Tăng trưởng',
    effectSummary: 'Thị trường ưu tiên tốc độ mở rộng user và Product-Market Fit.',
  },
  efficiency_era: {
    label: 'Kỷ nguyên Hiệu quả (Q8+)',
    shortLabel: 'Pha Hiệu quả (Q8+)',
    effectSummary: 'CAC tăng cao và thị trường phạt đốt tiền mở rộng thiếu bền vững.',
  },
};

export const COMPETITOR_PERSONALITY_CONFIG: Record<
  CompetitorPersonality,
  { label: string; description: string; badgeClass: string }
> = {
  aggressive: {
    label: 'Hung hăng',
    description: 'Mở rộng nhanh và sẵn sàng đáp trả trực diện khi bị giảm giá cạnh tranh.',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  deep_pocket: {
    label: 'Giàu vốn',
    description: 'Chống chịu tốt trước chiến tranh giá và có thể gửi đề nghị thâu tóm khi bạn yếu tiền.',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  cautious: {
    label: 'Thận trọng',
    description: 'Tăng trưởng ổn định, ưu tiên biên lợi nhuận và chất lượng sản phẩm.',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
};

export const INITIAL_COMPETITORS_BY_INDUSTRY: Record<
  IndustryId,
  Omit<Competitor, 'marketShare' | 'isAcquired'>[]
> = {
  saas_ai: [
    {
      id: 'comp_saas_1',
      name: 'VortexCloud AI',
      tagline: 'Tự động hóa quy trình B2B',
      personality: 'deep_pocket',
      revenue: 24_000,
      productScore: 34,
      valuation: 650_000,
    },
    {
      id: 'comp_saas_2',
      name: 'PromptScale',
      tagline: 'Copilot cho đội Sales',
      personality: 'aggressive',
      revenue: 18_000,
      productScore: 28,
      valuation: 420_000,
    },
    {
      id: 'comp_saas_3',
      name: 'KiloOps',
      tagline: 'Giám sát hạ tầng đám mây',
      personality: 'cautious',
      revenue: 15_000,
      productScore: 24,
      valuation: 350_000,
    },
  ],
  fintech: [
    {
      id: 'comp_fin_1',
      name: 'PayGrid VN',
      tagline: 'Cổng thanh toán đa kênh',
      personality: 'deep_pocket',
      revenue: 32_000,
      productScore: 36,
      valuation: 900_000,
    },
    {
      id: 'comp_fin_2',
      name: 'CreditFlow',
      tagline: 'Chấm điểm tín dụng SME',
      personality: 'aggressive',
      revenue: 25_000,
      productScore: 31,
      valuation: 680_000,
    },
    {
      id: 'comp_fin_3',
      name: 'VaultLedger',
      tagline: 'Quản trị ngân quỹ doanh nghiệp',
      personality: 'cautious',
      revenue: 19_000,
      productScore: 26,
      valuation: 480_000,
    },
  ],
  commerce: [
    {
      id: 'comp_com_1',
      name: 'FlashCart',
      tagline: 'Giao nhanh D2C 2 giờ',
      personality: 'aggressive',
      revenue: 28_000,
      productScore: 30,
      valuation: 600_000,
    },
    {
      id: 'comp_com_2',
      name: 'SocialMart',
      tagline: 'Thương mại qua livestream',
      personality: 'deep_pocket',
      revenue: 22_000,
      productScore: 27,
      valuation: 460_000,
    },
    {
      id: 'comp_com_3',
      name: 'BoxDirect',
      tagline: 'Chuỗi cung ứng hàng tiêu dùng',
      personality: 'cautious',
      revenue: 16_000,
      productScore: 23,
      valuation: 340_000,
    },
  ],
  edtech_health: [
    {
      id: 'comp_ed_1',
      name: 'MedMind Care',
      tagline: 'Khám từ xa & hồ sơ số',
      personality: 'deep_pocket',
      revenue: 21_000,
      productScore: 33,
      valuation: 580_000,
    },
    {
      id: 'comp_ed_2',
      name: 'SkillForge',
      tagline: 'Đào tạo AI cho doanh nghiệp',
      personality: 'aggressive',
      revenue: 17_500,
      productScore: 29,
      valuation: 430_000,
    },
    {
      id: 'comp_ed_3',
      name: 'VitaTrack',
      tagline: 'Theo dõi sức khỏe định kỳ',
      personality: 'cautious',
      revenue: 14_000,
      productScore: 25,
      valuation: 320_000,
    },
  ],
};

export const INDUSTRIES: Record<IndustryId, IndustryConfig> = {
  saas_ai: {
    id: 'saas_ai',
    name: 'SaaS / AI',
    badge: 'Biên lợi nhuận cao',
    description:
      'Phần mềm B2B & AI tự động hóa: chi phí vận hành cân bằng, tăng trưởng doanh thu định kỳ ổn định.',
    initialCash: 250_000,
    initialBaseBurnRate: 29_500,
    initialProductScore: 25,
    initialUsers: 120,
    initialArpu: 160,
    initialMorale: 80,
    initialDepartments: { engineers: 2, sales: 2, ops: 1 },
    tam: 60_000,
    grossMargin: 0.72,
    baseCac: 128,
    revenueBias: 1.02,
    burnBias: 0.96,
    preferredEventCategories: ['Đối thủ', 'Nội bộ'],
  },
  fintech: {
    id: 'fintech',
    name: 'FinTech',
    badge: 'Vốn lớn · Tuân thủ cao',
    description:
      'Thanh toán & tài chính số: vốn khởi đầu dồi dào, ARPU cao nhưng đốt tiền nền và rủi ro pháp lý lớn.',
    initialCash: 290_000,
    initialBaseBurnRate: 36_500,
    initialProductScore: 30,
    initialUsers: 95,
    initialArpu: 225,
    initialMorale: 76,
    initialDepartments: { engineers: 2, sales: 2, ops: 2 },
    tam: 52_000,
    grossMargin: 0.6,
    baseCac: 145,
    revenueBias: 0.99,
    burnBias: 1.04,
    preferredEventCategories: ['Khách hàng', 'Thị trường'],
  },
  commerce: {
    id: 'commerce',
    name: 'Commerce',
    badge: 'Tăng trưởng nhanh',
    description:
      'Thương mại điện tử & D2C: tệp người dùng ban đầu lớn, CAC thấp, viral mạnh nhưng biên lợi nhuận thấp hơn SaaS.',
    initialCash: 280_000,
    initialBaseBurnRate: 28_500,
    initialProductScore: 25,
    initialUsers: 220,
    initialArpu: 140,
    initialMorale: 82,
    initialDepartments: { engineers: 1, sales: 3, ops: 2 },
    tam: 90_000,
    grossMargin: 0.66,
    baseCac: 50,
    revenueBias: 1.06,
    burnBias: 0.99,
    preferredEventCategories: ['Thị trường', 'Đối thủ'],
  },
  edtech_health: {
    id: 'edtech_health',
    name: 'EdTech / Health',
    badge: 'Bền vững · Tinh thần cao',
    description:
      'Giáo dục & y tế số: đốt tiền tinh gọn, đội ngũ gắn kết cao, phù hợp chiến lược tăng trưởng dài hạn.',
    initialCash: 250_000,
    initialBaseBurnRate: 26_500,
    initialProductScore: 28,
    initialUsers: 165,
    initialArpu: 152,
    initialMorale: 86,
    initialDepartments: { engineers: 2, sales: 2, ops: 1 },
    tam: 60_000,
    grossMargin: 0.67,
    baseCac: 91,
    revenueBias: 1.06,
    burnBias: 0.85,
    preferredEventCategories: ['Nội bộ', 'Khách hàng'],
  },
};

export const INDUSTRY_LIST: IndustryConfig[] = [
  INDUSTRIES.saas_ai,
  INDUSTRIES.fintech,
  INDUSTRIES.commerce,
  INDUSTRIES.edtech_health,
];

export const INITIAL_CONFIG = {
  cash: INDUSTRIES.saas_ai.initialCash,
  baseBurnRate: INDUSTRIES.saas_ai.initialBaseBurnRate,
  productScore: INDUSTRIES.saas_ai.initialProductScore,
  users: INDUSTRIES.saas_ai.initialUsers,
  arpu: INDUSTRIES.saas_ai.initialArpu,
  morale: INDUSTRIES.saas_ai.initialMorale,
  equity: 100,
} as const;

export const FUNDING_ROUNDS: FundingRoundConfig[] = [
  {
    level: 0,
    name: 'Vòng Thiên thần (Angel)',
    cashGain: 250_000,
    equityDilution: 12,
    baseBurnIncrease: 12_000,
    moraleBonus: 5,
    valuationMultiplierBonus: 0.4,
    requirementText: 'Sẵn sàng gọi vốn ngay',
    isUnlocked: () => true,
  },
  {
    level: 1,
    name: 'Vòng Seed',
    cashGain: 600_000,
    equityDilution: 15,
    baseBurnIncrease: 25_000,
    moraleBonus: 6,
    valuationMultiplierBonus: 0.7,
    requirementText: 'Cần >= 350 người dùng hoặc Chất lượng SP >= 45',
    isUnlocked: (state: GameState) => state.users >= 350 || state.productScore >= 45,
  },
  {
    level: 2,
    name: 'Vòng Series A',
    cashGain: 1_500_000,
    equityDilution: 18,
    baseBurnIncrease: 45_000,
    moraleBonus: 8,
    valuationMultiplierBonus: 1.1,
    requirementText: 'Cần Doanh thu >= $120K/quý và Chất lượng SP >= 65',
    isUnlocked: (state: GameState) => state.revenue >= 120_000 && state.productScore >= 65,
  },
];

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeCompetitorUsers(
  competitors: Competitor[],
  arpu: number,
): number {
  return (competitors ?? [])
    .filter((c) => !c.isAcquired)
    .reduce(
      (sum, c) =>
        sum +
        Math.round(
          c.revenue / Math.max(40, arpu * (0.5 + c.productScore / 100)),
        ),
      0,
    );
}

export function computeMarketSaturation(state: GameState): {
  effectiveTam: number;
  competitorUsers: number;
  totalMarketUsers: number;
  availableMarket: number;
  saturation: number;
} {
  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const effectiveTam = industryConfig.tam;
  const competitorUsers = computeCompetitorUsers(
    state.competitors ?? [],
    state.arpu,
  );
  const totalMarketUsers = Math.max(0, state.users) + competitorUsers;
  const availableMarket = Math.max(0, effectiveTam - totalMarketUsers);
  const saturation = clampNumber(
    1 - totalMarketUsers / Math.max(1, effectiveTam),
    0,
    1,
  );
  return {
    effectiveTam,
    competitorUsers,
    totalMarketUsers,
    availableMarket,
    saturation,
  };
}

export function computeEffectiveCac(state: GameState): number {
  const industryConfig = INDUSTRIES[state.industry] ?? INDUSTRIES.saas_ai;
  const { saturation } = computeMarketSaturation(state);
  const cmo = (state.executives ?? []).find((e) => e.role === 'CMO');
  const salesCount = Math.max(0, state.departments?.sales ?? 0);
  const cacSlope =
    DIFFICULTY_CONFIG[state.difficulty ?? 'standard'].cacSaturationSlope;
  const saturationCacMult = 1 + (1 - saturation) * cacSlope;
  const growthStreak = Math.max(0, state.actionStreaks?.growth_campaign ?? 0);
  const qualityGap = Math.max(0, 45 - state.productScore);
  const qualityCacMult =
    qualityGap > 0 && (growthStreak >= 1 || state.users > 350)
      ? Math.min(1.35, 1 + (qualityGap / 45) * (0.15 + growthStreak * 0.08))
      : 1;
  const cmoCacFactor = cmo ? Math.max(0.64, 1 - cmo.power * 0.12) : 1;
  const salesCacFactor = Math.max(0.7, 1 - salesCount * 0.03);
  const sentimentCacFactor = state.marketSentiment === 'tech_wave' ? 0.85 : 1;
  const regimeCacFactor =
    state.gameMode === 'standard' && state.quarter >= 8
      ? state.difficulty === 'hard'
        ? 1.55
        : 1.45
      : 1;
  return Math.max(
    25,
    Math.round(
      industryConfig.baseCac *
        saturationCacMult *
        qualityCacMult *
        cmoCacFactor *
        salesCacFactor *
        sentimentCacFactor *
        regimeCacFactor,
    ),
  );
}

export const DOWN_ROUND_RUNWAY_MONTHS = 7;
export const SEVERE_DISTRESS_RUNWAY_MONTHS = 5.5;
export const LOW_RUNWAY_WARNING_MONTHS = 6;
export const CRITICAL_RUNWAY_WARNING_MONTHS = 3;

export type RunwayWarningState =
  | {
      status: 'bankrupt';
      runwayMonths: 0;
      isLowRunway: true;
      isEarlyQuarter: boolean;
      hasMoreFundingRounds: boolean;
      recommendFundraise: boolean;
      shouldShowEarlyFundraisingGuide: boolean;
      message: string;
    }
  | {
      status: 'critical';
      runwayMonths: number;
      isLowRunway: true;
      isEarlyQuarter: boolean;
      hasMoreFundingRounds: boolean;
      recommendFundraise: boolean;
      shouldShowEarlyFundraisingGuide: boolean;
      message: string;
    }
  | {
      status: 'caution';
      runwayMonths: number;
      isLowRunway: true;
      isEarlyQuarter: boolean;
      hasMoreFundingRounds: boolean;
      recommendFundraise: boolean;
      shouldShowEarlyFundraisingGuide: boolean;
      message: string;
    }
  | {
      status: 'healthy';
      runwayMonths: number;
      isLowRunway: false;
      isEarlyQuarter: boolean;
      hasMoreFundingRounds: boolean;
      recommendFundraise: false;
      shouldShowEarlyFundraisingGuide: false;
      message: null;
    };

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

/**
 * Pure derived Runway warning state for onboarding (Q1-Q3) and low-runway alerts (< 6 months).
 */
export function getRunwayWarningState(
  state: Pick<
    GameState,
    'cash' | 'revenue' | 'lastQuarterBurn' | 'quarter' | 'fundingRound'
  >,
): RunwayWarningState {
  const runwayMonths = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  const isEarlyQuarter = state.quarter >= 1 && state.quarter <= 3;
  const hasMoreFundingRounds = state.fundingRound < FUNDING_ROUNDS.length;

  if (state.cash <= 0) {
    return {
      status: 'bankrupt',
      runwayMonths: 0,
      isLowRunway: true,
      isEarlyQuarter,
      hasMoreFundingRounds,
      recommendFundraise: hasMoreFundingRounds,
      shouldShowEarlyFundraisingGuide: isEarlyQuarter && hasMoreFundingRounds,
      message: 'Tiền mặt đã cạn: cần gọi vốn hoặc cắt burn khẩn cấp ngay.',
    };
  }

  if (runwayMonths < CRITICAL_RUNWAY_WARNING_MONTHS) {
    return {
      status: 'critical',
      runwayMonths,
      isLowRunway: true,
      isEarlyQuarter,
      hasMoreFundingRounds,
      recommendFundraise: hasMoreFundingRounds,
      shouldShowEarlyFundraisingGuide: isEarlyQuarter && hasMoreFundingRounds,
      message: `Runway nguy cấp (${runwayMonths.toFixed(1)} tháng < 3 tháng): nguy cơ phá sản cao nếu không gọi vốn hoặc tối ưu chi phí.`,
    };
  }

  if (runwayMonths < LOW_RUNWAY_WARNING_MONTHS) {
    return {
      status: 'caution',
      runwayMonths,
      isLowRunway: true,
      isEarlyQuarter,
      hasMoreFundingRounds,
      recommendFundraise: hasMoreFundingRounds,
      shouldShowEarlyFundraisingGuide: isEarlyQuarter && hasMoreFundingRounds,
      message: `Runway thấp (${runwayMonths.toFixed(1)} tháng < 6 tháng): cân nhắc gọi vốn sớm hoặc siết burn.`,
    };
  }

  return {
    status: 'healthy',
    runwayMonths,
    isLowRunway: false,
    isEarlyQuarter,
    hasMoreFundingRounds,
    recommendFundraise: false,
    shouldShowEarlyFundraisingGuide: false,
    message: null,
  };
}

export const MORALE_WARNING_THRESHOLD = 50;
export const MORALE_CRITICAL_THRESHOLD = 25;
export const MORALE_BURNOUT_STREAK_LIMIT = 4;

export type MoraleWarningState =
  | {
      status: 'critical';
      morale: number;
      lowMoraleQuarters: number;
      isLowMorale: true;
      recommendTeamCulture: true;
      message: string;
    }
  | {
      status: 'caution';
      morale: number;
      lowMoraleQuarters: number;
      isLowMorale: true;
      recommendTeamCulture: true;
      message: string;
    }
  | {
      status: 'healthy';
      morale: number;
      lowMoraleQuarters: number;
      isLowMorale: false;
      recommendTeamCulture: false;
      message: null;
    };

/**
 * Pure derived Morale warning state when Morale < 50 (caution) or < 25 (critical).
 */
export function getMoraleWarningState(
  state: Pick<GameState, 'morale' | 'lowMoraleQuarters'>,
): MoraleWarningState {
  const morale = Math.round(state.morale);
  const lowMoraleQuarters = Math.max(0, state.lowMoraleQuarters ?? 0);

  if (morale < MORALE_CRITICAL_THRESHOLD) {
    return {
      status: 'critical',
      morale,
      lowMoraleQuarters,
      isLowMorale: true,
      recommendTeamCulture: true,
      message: `Tinh thần nguy cấp (${morale}/100 < 25): hiệu suất và doanh thu đang bị giảm mạnh. Hãy dùng thẻ "Chăm sóc đội ngũ" ngay để tránh kiệt sức toàn diện.`,
    };
  }

  if (morale < MORALE_WARNING_THRESHOLD) {
    return {
      status: 'caution',
      morale,
      lowMoraleQuarters,
      isLowMorale: true,
      recommendTeamCulture: true,
      message: `Tinh thần thấp (${morale}/100 < 50): đội ngũ bắt đầu quá tải. Hãy dùng thẻ "Chăm sóc đội ngũ" để phục hồi tinh thần và giữ hiệu suất ổn định.`,
    };
  }

  return {
    status: 'healthy',
    morale,
    lowMoraleQuarters,
    isLowMorale: false,
    recommendTeamCulture: false,
    message: null,
  };
}

/**
 * In Hard mode, investors scrutinize startups whose quarterly burn exceeds 2.2x revenue.
 */
export function hasHardModeBurnScrutiny(
  state: Pick<GameState, 'difficulty' | 'lastQuarterBurn' | 'revenue'>,
): boolean {
  return (
    state.difficulty === 'hard' &&
    state.lastQuarterBurn > Math.max(45_000, state.revenue * 2.2)
  );
}

export function computeFundingDilution(
  state: GameState,
  roundIndex: number,
): number {
  const round = FUNDING_ROUNDS[roundIndex];
  if (!round) return 0;
  const runway = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  const isSevereDistress = runway < SEVERE_DISTRESS_RUNWAY_MONTHS;
  const isDownRound = runway < DOWN_ROUND_RUNWAY_MONTHS;
  const burnScrutiny = hasHardModeBurnScrutiny(state);
  const downRoundValFactor = isSevereDistress ? 0.38 : isDownRound ? 0.55 : 1;
  const scrutinyValFactor = burnScrutiny ? 0.78 : 1;
  const preMoney = Math.max(
    300_000,
    Math.round(state.valuation * downRoundValFactor * scrutinyValFactor),
  );
  const rawPct = (round.cashGain / (preMoney + round.cashGain)) * 100;
  const cfo = (state.executives ?? []).find((e) => e.role === 'CFO');
  const cfoSavings = cfo ? cfo.power * 1.5 : 0;
  const sentimentSavings = state.marketSentiment === 'capital_boom' ? 2 : 0;
  const scrutinyPenalty = burnScrutiny ? 4 : 0;
  const maxDilution = isDownRound || burnScrutiny ? 44 : 28;
  return clampNumber(
    Number((rawPct + scrutinyPenalty - cfoSavings - sentimentSavings).toFixed(1)),
    6,
    maxDilution,
  );
}

export interface TermSheetOffer {
  type: TermSheetType;
  title: string;
  badge: string;
  description: string;
  cashGain: number;
  equityDilution: number;
  baseBurnIncrease: number;
  moraleBonus: number;
  valuationMultiplierBonus: number;
  liquidationPreferenceMultiple: number;
  convertibleDebt: number;
  riskWarning?: string;
}

export function getTermSheetOffers(
  state: GameState,
  roundIndex: number,
): TermSheetOffer[] {
  const round = FUNDING_ROUNDS[roundIndex];
  if (!round) return [];
  const runway = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  const isSevereDistress = runway < SEVERE_DISTRESS_RUNWAY_MONTHS;
  const isDownRound = runway < DOWN_ROUND_RUNWAY_MONTHS;
  const burnScrutiny = hasHardModeBurnScrutiny(state);
  const standardDilution = computeFundingDilution(state, roundIndex);
  const cleanCash = isSevereDistress
    ? Math.round(round.cashGain * 0.8)
    : isDownRound
      ? Math.round(round.cashGain * 0.92)
      : round.cashGain;
  const cleanPrefMultiple = isSevereDistress
    ? state.difficulty === 'hard'
      ? 2
      : 1.5
    : isDownRound
      ? state.difficulty === 'hard'
        ? 1.5
        : 1.25
      : burnScrutiny
        ? 1.5
        : 1;
  const cleanValBonus = isSevereDistress
    ? Number((round.valuationMultiplierBonus * 0.2 - 0.25).toFixed(2))
    : isDownRound
      ? Number((round.valuationMultiplierBonus * 0.45 - 0.1).toFixed(2))
      : burnScrutiny
        ? Number((round.valuationMultiplierBonus * 0.7).toFixed(2))
        : round.valuationMultiplierBonus;
  const aggressiveCash = Math.round(
    round.cashGain * (isSevereDistress ? 1.1 : isDownRound ? 1.2 : 1.35),
  );
  const aggressiveDilution = clampNumber(
    Number((standardDilution * (isDownRound ? 0.84 : 0.76)).toFixed(1)),
    4,
    36,
  );
  const aggressivePrefMultiple = isSevereDistress ? 2.5 : 2;
  const noteCash = Math.round(round.cashGain * (isDownRound ? 0.58 : 0.65));
  const noteDebt = Math.round(
    noteCash * (isDownRound ? 1.45 : burnScrutiny ? 1.3 : 1.15),
  );

  return [
    {
      type: 'clean_standard',
      title: isSevereDistress
        ? 'Gói Down-round Khẩn cấp (Ép định giá)'
        : isDownRound
          ? 'Gói Down-round (Runway < 7 tháng)'
          : burnScrutiny
            ? 'Gói Tiêu chuẩn (Siết Burn-to-Revenue)'
            : 'Gói Tiêu chuẩn Sạch (Clean 1x)',
      badge: isDownRound
        ? 'Down-round · Cảnh báo'
        : burnScrutiny
          ? 'Hard Scrutiny · 1.5x Pref'
          : 'An toàn · Khuyên dùng',
      description: isSevereDistress
        ? `Runway quá mỏng (< ${SEVERE_DISTRESS_RUNWAY_MONTHS} tháng) khiến nhà đầu tư cắt 20% vốn giải ngân, ép định giá và áp đặt Liquidation Preference ${cleanPrefMultiple}x.`
        : isDownRound
          ? `Runway dưới ${DOWN_ROUND_RUNWAY_MONTHS} tháng khiến định giá bị chiết khấu và áp Liquidation Preference ${cleanPrefMultiple}x.`
          : burnScrutiny
            ? 'Hard Mode: Burn vượt 2.2x doanh thu khiến quỹ đầu tư siết định giá và áp 1.5x Liquidation Preference.'
            : 'Định giá chuẩn thị trường, Liquidation Preference 1x (nhà đầu tư chỉ ưu tiên tối đa đúng số vốn đã rót hoặc chuyển đổi cổ phần).',
      cashGain: cleanCash,
      equityDilution: standardDilution,
      baseBurnIncrease: round.baseBurnIncrease,
      moraleBonus: isSevereDistress
        ? Math.max(1, round.moraleBonus - 4)
        : isDownRound
          ? Math.max(2, round.moraleBonus - 2)
          : round.moraleBonus,
      valuationMultiplierBonus: cleanValBonus,
      liquidationPreferenceMultiple: cleanPrefMultiple,
      convertibleDebt: 0,
      ...(isDownRound || burnScrutiny
        ? {
            riskWarning: isDownRound
              ? `Down-round: Liquidation Preference ${cleanPrefMultiple}x & pha loãng nặng!`
              : 'Hard Scrutiny: Burn > 2.2x doanh thu làm tăng pha loãng & áp 1.5x Pref!',
          }
        : {}),
    },
    {
      type: 'aggressive_2x',
      title:
        aggressivePrefMultiple > 2
          ? `Gói Tăng trưởng Mạnh (${aggressivePrefMultiple}x Pref)`
          : 'Gói Tăng trưởng Mạnh (2x Pref)',
      badge: `Tiền nhiều · Bẫy ${aggressivePrefMultiple}x`,
      description:
        `Nhận thêm vốn và ít pha loãng hơn, nhưng kèm điều khoản Liquidation Preference ${aggressivePrefMultiple}x: nhà đầu tư thu hồi gấp ${aggressivePrefMultiple}x vốn trước khi chia cho Founder nếu Exit thấp!`,
      cashGain: aggressiveCash,
      equityDilution: aggressiveDilution,
      baseBurnIncrease: Math.round(round.baseBurnIncrease * 1.2),
      moraleBonus: round.moraleBonus + 2,
      valuationMultiplierBonus: Number(
        (round.valuationMultiplierBonus + (isDownRound ? 0.1 : 0.3)).toFixed(2),
      ),
      liquidationPreferenceMultiple: aggressivePrefMultiple,
      convertibleDebt: 0,
      riskWarning: 'Nếu bán công ty giá thấp, Founder có thể nhận $0!',
    },
    {
      type: 'convertible_note',
      title: 'Trái phiếu Chuyển đổi (Convertible Note)',
      badge: '0% Pha loãng ngay',
      description:
        'Giải ngân nhanh tiền mặt cỡ vừa mà không mất % cổ phần ngay lập tức, nhưng ghi nhận khoản nợ ưu tiên phải trả trước khi chia tiền lúc Exit.',
      cashGain: noteCash,
      equityDilution: 0,
      baseBurnIncrease: Math.round(round.baseBurnIncrease * 0.6),
      moraleBonus: Math.max(2, round.moraleBonus - 2),
      valuationMultiplierBonus: Number(
        (round.valuationMultiplierBonus * 0.5).toFixed(2),
      ),
      liquidationPreferenceMultiple: 0,
      convertibleDebt: noteDebt,
      riskWarning: `Cộng ${noteDebt.toLocaleString('en-US')} USD nợ ưu tiên lúc Exit`,
    },
  ];
}

export const INITIAL_EXECUTIVE_POOL: Executive[] = [
  {
    id: 'exec_cto_jr',
    name: 'Nguyễn Minh Quân',
    role: 'CTO',
    tier: 'Junior',
    quarterlySalary: 9_000,
    signingBonus: 12_000,
    loyalty: 75,
    power: 1,
    summary: '+2 SP/quý, +2 SP khi R&D, giảm ngưỡng sập hệ thống (-6)',
  },
  {
    id: 'exec_cto_vet',
    name: 'Trần Hoàng Bảo',
    role: 'CTO',
    tier: 'Veteran',
    quarterlySalary: 16_000,
    signingBonus: 25_000,
    loyalty: 72,
    power: 2,
    summary: '+4 SP/quý, +4 SP khi R&D, giảm ngưỡng sập hệ thống (-12)',
  },
  {
    id: 'exec_cto_star',
    name: 'Lê Khắc Duy',
    role: 'CTO',
    tier: 'Star',
    quarterlySalary: 26_000,
    signingBonus: 45_000,
    loyalty: 68,
    power: 3,
    summary: '+6 SP/quý, +6 SP khi R&D, giảm ngưỡng sập hệ thống (-18)',
  },
  {
    id: 'exec_cmo_jr',
    name: 'Phạm Thảo Vy',
    role: 'CMO',
    tier: 'Junior',
    quarterlySalary: 8_500,
    signingBonus: 11_000,
    loyalty: 75,
    power: 1,
    summary: '+3% tăng trưởng tự nhiên, +5% Users khi Growth, giảm 25% ép thị phần',
  },
  {
    id: 'exec_cmo_vet',
    name: 'Đặng Ngọc Linh',
    role: 'CMO',
    tier: 'Veteran',
    quarterlySalary: 15_000,
    signingBonus: 24_000,
    loyalty: 70,
    power: 2,
    summary: '+6% tăng trưởng tự nhiên, +10% Users khi Growth, giảm 50% ép thị phần',
  },
  {
    id: 'exec_cmo_star',
    name: 'Vũ Gia Hân',
    role: 'CMO',
    tier: 'Star',
    quarterlySalary: 24_000,
    signingBonus: 42_000,
    loyalty: 66,
    power: 3,
    summary: '+9% tăng trưởng tự nhiên, +15% Users khi Growth, giảm 75% ép thị phần',
  },
  {
    id: 'exec_cfo_jr',
    name: 'Hoàng Đức Anh',
    role: 'CFO',
    tier: 'Junior',
    quarterlySalary: 8_000,
    signingBonus: 10_000,
    loyalty: 76,
    power: 1,
    summary: '-3% Burn nền, giảm 1.5% pha loãng gọi vốn, +0.25x bội số định giá',
  },
  {
    id: 'exec_cfo_vet',
    name: 'Ngô Thanh Tùng',
    role: 'CFO',
    tier: 'Veteran',
    quarterlySalary: 14_500,
    signingBonus: 22_000,
    loyalty: 72,
    power: 2,
    summary: '-6% Burn nền, giảm 3% pha loãng gọi vốn, +0.5x định giá & +8% IPO',
  },
  {
    id: 'exec_cfo_star',
    name: 'Bùi Phương Nam',
    role: 'CFO',
    tier: 'Star',
    quarterlySalary: 23_000,
    signingBonus: 40_000,
    loyalty: 68,
    power: 3,
    summary: '-9% Burn nền, giảm 4.5% pha loãng gọi vốn, +0.75x định giá & +12% IPO',
  },
];

export const MARKET_SENTIMENT_CONFIG: Record<
  MarketSentimentId,
  {
    id: MarketSentimentId;
    label: string;
    shortLabel: string;
    description: string;
    effectSummary: string;
    badgeClass: string;
  }
> = {
  tech_wave: {
    id: 'tech_wave',
    label: 'Sóng Công nghệ & AI',
    shortLabel: 'Sóng Tech & AI',
    description: 'Tin tức công nghệ & AI chiếm ưu thế, dòng người dùng và định giá tech tăng mạnh.',
    effectSummary: '+15% tăng trưởng user · +10% hệ số định giá (SaaS/AI) / +8% (ngành khác)',
    badgeClass: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  capital_boom: {
    id: 'capital_boom',
    label: 'Dòng vốn Sôi động',
    shortLabel: 'Dòng vốn Sôi động',
    description: 'Thị trường vốn tích cực, nhà đầu tư sẵn sàng trả giá cao cho cổ phần startup.',
    effectSummary: '-2% pha loãng cổ phần khi gọi vốn · +12% định giá chào sàn IPO',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  macro_caution: {
    id: 'macro_caution',
    label: 'Thận trọng Vĩ mô',
    shortLabel: 'Thận trọng Vĩ mô',
    description: 'Áp lực vĩ mô khiến chi phí vận hành tăng nhẹ, ưu ái doanh nghiệp có lãi.',
    effectSummary: '+5% chi phí vận hành (burn) · +10% doanh thu nếu dòng tiền dương',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
};
