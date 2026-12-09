import type { FundingRoundConfig, GameState } from './types';

export const MAX_QUARTERS = 16;
export const MIN_BASE_BURN_RATE = 20_000;

export const INITIAL_CONFIG = {
  cash: 250_000,
  baseBurnRate: 45_000,
  productScore: 25,
  users: 120,
  arpu: 160,
  morale: 80,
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
    requirementText: 'Cần Doanh thu >= $120K/quý và Chất lượng SP >= 65',
    isUnlocked: (state: GameState) => state.revenue >= 120_000 && state.productScore >= 65,
  },
];
