import type {
  Competitor,
  FundingRoundConfig,
  GameState,
  IndustryConfig,
  IndustryId,
  MacroCycle,
} from './types';

export const MAX_QUARTERS = 16;
export const MAX_ENDLESS_QUARTERS = 1000;
export const MIN_BASE_BURN_RATE = 20_000;
export const MAX_VALUATION = 1_000_000_000_000;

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

export const INITIAL_COMPETITORS_BY_INDUSTRY: Record<
  IndustryId,
  Omit<Competitor, 'marketShare' | 'isAcquired'>[]
> = {
  saas_ai: [
    {
      id: 'comp_saas_1',
      name: 'VortexCloud AI',
      tagline: 'Tự động hóa quy trình B2B',
      revenue: 24_000,
      productScore: 34,
      valuation: 650_000,
    },
    {
      id: 'comp_saas_2',
      name: 'PromptScale',
      tagline: 'Copilot cho đội Sales',
      revenue: 18_000,
      productScore: 28,
      valuation: 420_000,
    },
    {
      id: 'comp_saas_3',
      name: 'KiloOps',
      tagline: 'Giám sát hạ tầng đám mây',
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
      revenue: 32_000,
      productScore: 36,
      valuation: 900_000,
    },
    {
      id: 'comp_fin_2',
      name: 'CreditFlow',
      tagline: 'Chấm điểm tín dụng SME',
      revenue: 25_000,
      productScore: 31,
      valuation: 680_000,
    },
    {
      id: 'comp_fin_3',
      name: 'VaultLedger',
      tagline: 'Quản trị ngân quỹ doanh nghiệp',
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
      revenue: 28_000,
      productScore: 30,
      valuation: 600_000,
    },
    {
      id: 'comp_com_2',
      name: 'SocialMart',
      tagline: 'Thương mại qua livestream',
      revenue: 22_000,
      productScore: 27,
      valuation: 460_000,
    },
    {
      id: 'comp_com_3',
      name: 'BoxDirect',
      tagline: 'Chuỗi cung ứng hàng tiêu dùng',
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
      revenue: 21_000,
      productScore: 33,
      valuation: 580_000,
    },
    {
      id: 'comp_ed_2',
      name: 'SkillForge',
      tagline: 'Đào tạo AI cho doanh nghiệp',
      revenue: 17_500,
      productScore: 29,
      valuation: 430_000,
    },
    {
      id: 'comp_ed_3',
      name: 'VitaTrack',
      tagline: 'Theo dõi sức khỏe định kỳ',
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
    initialBaseBurnRate: 45_000,
    initialProductScore: 25,
    initialUsers: 120,
    initialArpu: 160,
    initialMorale: 80,
    revenueBias: 1.0,
    burnBias: 1.0,
    preferredEventCategories: ['Đối thủ', 'Nội bộ'],
  },
  fintech: {
    id: 'fintech',
    name: 'FinTech',
    badge: 'Vốn lớn · Tuân thủ cao',
    description:
      'Thanh toán & tài chính số: vốn khởi đầu dồi dào, ARPU cao nhưng đốt tiền nền và rủi ro pháp lý lớn.',
    initialCash: 340_000,
    initialBaseBurnRate: 56_000,
    initialProductScore: 30,
    initialUsers: 95,
    initialArpu: 225,
    initialMorale: 76,
    revenueBias: 1.08,
    burnBias: 1.1,
    preferredEventCategories: ['Khách hàng', 'Thị trường'],
  },
  commerce: {
    id: 'commerce',
    name: 'Commerce',
    badge: 'Tăng trưởng nhanh',
    description:
      'Thương mại điện tử & D2C: tệp người dùng ban đầu lớn, dễ viral nhưng biên doanh thu mỏng hơn.',
    initialCash: 220_000,
    initialBaseBurnRate: 46_000,
    initialProductScore: 22,
    initialUsers: 220,
    initialArpu: 95,
    initialMorale: 82,
    revenueBias: 0.96,
    burnBias: 1.05,
    preferredEventCategories: ['Thị trường', 'Đối thủ'],
  },
  edtech_health: {
    id: 'edtech_health',
    name: 'EdTech / Health',
    badge: 'Bền vững · Tinh thần cao',
    description:
      'Giáo dục & y tế số: đốt tiền tinh gọn, đội ngũ gắn kết cao, phù hợp chiến lược tăng trưởng dài hạn.',
    initialCash: 240_000,
    initialBaseBurnRate: 42_000,
    initialProductScore: 28,
    initialUsers: 145,
    initialArpu: 135,
    initialMorale: 86,
    revenueBias: 1.02,
    burnBias: 0.92,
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
