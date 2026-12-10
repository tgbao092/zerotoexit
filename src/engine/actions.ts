import { FUNDING_ROUNDS } from './constants';
import type { ActionAvailability, ActionDefinition, ActionId, GameState } from './types';

export const ACTION_DEFINITIONS: Record<ActionId, ActionDefinition> = {
  product_sprint: {
    id: 'product_sprint',
    title: 'Phát triển tính năng',
    subtitle: 'Product & Engineering Sprint',
    description: 'Tập trung R&D nâng cấp lõi sản phẩm, giảm lỗi và tăng độ hài lòng.',
    oneTimeCost: 25_000,
    tags: ['+10 Chất lượng SP', '+$2K Burn nền', '-4 Tinh thần'],
  },
  growth_campaign: {
    id: 'growth_campaign',
    title: 'Chiến dịch tăng trưởng',
    subtitle: 'Performance Marketing',
    description: 'Đẩy mạnh quảng cáo đa kênh và phễu giới thiệu để mở rộng tập người dùng.',
    oneTimeCost: 30_000,
    tags: ['+25% Người dùng', '+45 Người dùng mới', '-2 Tinh thần'],
  },
  ops_optimization: {
    id: 'ops_optimization',
    title: 'Tối ưu vận hành',
    subtitle: 'Lean Cost Restructuring',
    description: 'Cắt giảm chi phí hạ tầng, tinh gọn quy trình để kéo dài Runway.',
    oneTimeCost: 5_000,
    tags: ['-15% Burn nền', '-3 Tinh thần'],
  },
  team_culture: {
    id: 'team_culture',
    title: 'Chăm sóc đội ngũ',
    subtitle: 'Team Offsite & Retention',
    description: 'Thưởng hiệu suất, nghỉ ngơi phục hồi và tái gắn kết nhân sự nòng cốt.',
    oneTimeCost: 15_000,
    tags: ['+14 Tinh thần', '+2 Chất lượng SP'],
  },
  b2b_sales: {
    id: 'b2b_sales',
    title: 'Đẩy mạnh Sales B2B',
    subtitle: 'Enterprise GTM Push',
    description: 'Chốt hợp đồng doanh nghiệp giá trị cao, nâng doanh thu bình quân mỗi khách.',
    oneTimeCost: 20_000,
    tags: ['+12% ARPU', '+25 Khách B2B', '-3 Tinh thần'],
  },
  competitive_strike: {
    id: 'competitive_strike',
    title: 'Chiến tranh giá / Săn nhân sự',
    subtitle: 'Competitive Counter-Move',
    description: 'Giảm giá chiến lược & săn nhân sự chủ chốt để kìm hãm đối thủ dẫn đầu.',
    oneTimeCost: 22_000,
    tags: ['Giảm 15% DT đối thủ đầu', '+8% Người dùng', '-5 Tinh thần'],
  },
  fundraise: {
    id: 'fundraise',
    title: 'Gọi vốn đầu tư',
    subtitle: 'Venture Fundraising',
    description: 'Pitching với quỹ đầu tư để bơm tiền mặt mở rộng quy mô, đổi lại pha loãng cổ phần.',
    oneTimeCost: 10_000,
    tags: ['Nhận tiền mặt', 'Giảm cổ phần'],
  },
};

export const ACTION_ORDER: ActionId[] = [
  'product_sprint',
  'growth_campaign',
  'ops_optimization',
  'team_culture',
  'b2b_sales',
  'competitive_strike',
  'fundraise',
];

function formatShortUsd(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `$${Math.round(amount / 1_000)}K`;
}

export function getAvailableActions(state: GameState): ActionAvailability[] {
  return ACTION_ORDER.map((id) => {
    const def = ACTION_DEFINITIONS[id];

    if (id === 'competitive_strike') {
      const hasActiveCompetitor = (state.competitors ?? []).some(
        (c) => !c.isAcquired,
      );
      return {
        definition: def,
        available: hasActiveCompetitor,
        reason: hasActiveCompetitor
          ? undefined
          : 'Bạn đã thâu tóm toàn bộ đối thủ trong ngành.',
        dynamicCost: def.oneTimeCost,
        dynamicTags: def.tags,
      };
    }

    if (id !== 'fundraise') {
      return {
        definition: def,
        available: true,
        dynamicCost: def.oneTimeCost,
        dynamicTags: def.tags,
      };
    }

    const nextRound = FUNDING_ROUNDS[state.fundingRound];
    if (!nextRound) {
      return {
        definition: def,
        available: false,
        reason: 'Đã hoàn tất toàn bộ các vòng gọi vốn (Angel, Seed, Series A).',
        dynamicCost: 0,
        dynamicTags: ['Đã tối đa vòng vốn'],
      };
    }

    const unlocked = nextRound.isUnlocked(state);
    return {
      definition: {
        ...def,
        title: `Gọi vốn: ${nextRound.name}`,
      },
      available: unlocked,
      reason: unlocked ? undefined : nextRound.requirementText,
      dynamicCost: def.oneTimeCost,
      dynamicTags: [
        `+${formatShortUsd(nextRound.cashGain)} Tiền mặt`,
        `-${nextRound.equityDilution}% Cổ phần`,
        `+${nextRound.valuationMultiplierBonus}x Bội số định giá`,
        `+${formatShortUsd(nextRound.baseBurnIncrease)} Burn nền`,
      ],
    };
  });
}
