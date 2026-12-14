import {
  calculateRunwayMonths,
  computeEffectiveCac,
  computeFundingDilution,
  computeMarketSaturation,
  DOWN_ROUND_RUNWAY_MONTHS,
  FUNDING_ROUNDS,
  hasHardModeBurnScrutiny,
  LOW_RUNWAY_WARNING_MONTHS,
} from './constants.js';
import type {
  ActionAvailability,
  ActionDefinition,
  ActionId,
  EffectiveGambleInfo,
  GameState,
  IndustryId,
} from './types.js';

export const ACTION_DEFINITIONS: Record<ActionId, ActionDefinition> = {
  product_sprint: {
    id: 'product_sprint',
    title: 'Phát triển tính năng',
    subtitle: 'Product & Engineering Sprint',
    description: 'Tập trung R&D nâng cấp lõi sản phẩm, giảm lỗi và tăng độ hài lòng.',
    oneTimeCost: 14_000,
    tags: ['+10 Chất lượng SP', 'PLG khi SP ≥ 55', '-3 Tinh thần'],
  },
  growth_campaign: {
    id: 'growth_campaign',
    title: 'Chiến dịch tăng trưởng',
    subtitle: 'Performance Marketing',
    description: 'Đẩy mạnh quảng cáo đa kênh và phễu giới thiệu để mở rộng tập người dùng.',
    oneTimeCost: 12_000,
    tags: ['Ngân sách $12K / CAC', 'Tăng trưởng theo TAM & CMO', '-2 Tinh thần'],
  },
  ops_optimization: {
    id: 'ops_optimization',
    title: 'Tối ưu vận hành',
    subtitle: 'Lean Cost Restructuring',
    description: 'Cắt giảm chi phí hạ tầng, tinh gọn quy trình để kéo dài Runway.',
    oneTimeCost: 5_000,
    tags: ['-6.5% Burn nền', '-3 Tinh thần'],
  },
  team_culture: {
    id: 'team_culture',
    title: 'Chăm sóc đội ngũ',
    subtitle: 'Team Offsite & Retention',
    description: 'Thưởng hiệu suất, nghỉ ngơi phục hồi và tái gắn kết nhân sự nòng cốt.',
    oneTimeCost: 10_000,
    tags: ['+14 Tinh thần', '+2 Chất lượng SP'],
  },
  b2b_sales: {
    id: 'b2b_sales',
    title: 'Đẩy mạnh Sales B2B',
    subtitle: 'Enterprise GTM Push',
    description: 'Chốt hợp đồng doanh nghiệp giá trị cao, nâng doanh thu bình quân mỗi khách.',
    oneTimeCost: 18_000,
    tags: ['+3.4% ARPU', '+22 Khách B2B', '-3 Tinh thần'],
  },
  competitive_strike: {
    id: 'competitive_strike',
    title: 'Chiến tranh giá / Săn nhân sự',
    subtitle: 'Competitive Counter-Move',
    description: 'Giảm giá chiến lược & săn nhân sự chủ chốt để kìm hãm đối thủ dẫn đầu.',
    oneTimeCost: 22_000,
    tags: ['Giảm 15% DT đối thủ đầu', '+6% Người dùng', '-7 Tinh thần'],
  },
  fundraise: {
    id: 'fundraise',
    title: 'Gọi vốn đầu tư',
    subtitle: 'Venture Fundraising',
    description: 'Pitching với quỹ đầu tư để bơm tiền mặt mở rộng quy mô, đổi lại pha loãng cổ phần.',
    oneTimeCost: 10_000,
    tags: ['Nhận tiền mặt', 'Giảm cổ phần'],
  },
  gray_hat_viral: {
    id: 'gray_hat_viral',
    title: 'Growth Hacking "Vùng Xám"',
    subtitle: 'Gray-Hat Viral Loop',
    description:
      'Khai thác kẽ hở thuật toán & spam mời bạn bè để kéo người dùng cực rẻ; khi Runway < 6 tháng có thể bật kiếm tiền nhanh.',
    oneTimeCost: 8_000,
    riskLevel: 'extreme',
    tags: ['Chi phí thấp', 'Biến động Users lớn'],
    gamble: {
      successChance: 0.6,
      successLabel: '+45% Người dùng mới ngay (+$10K nếu Runway < 6T)',
      failureLabel: 'Khóa kênh: -$22K Tiền mặt (-$18K nếu RW < 6T), -12 Tinh thần',
    },
  },
  all_in_ai_pivot: {
    id: 'all_in_ai_pivot',
    title: 'Đặt cược Toàn lực vào Lõi AI',
    subtitle: 'All-in AI Pivot',
    description:
      'Đốt lượng tiền mặt lớn để tái kiến trúc lõi AI thế hệ mới; có CTO dẫn dắt sẽ tăng mạnh tỷ lệ thành công.',
    oneTimeCost: 50_000,
    riskLevel: 'extreme',
    tags: ['+$6K Burn nền', 'Đột phá SP & Định giá'],
    gamble: {
      successChance: 0.64,
      successLabel: '+25 Chất lượng SP, +0.9x Định giá',
      failureLabel: 'Trễ tiến độ: -0.4x Định giá, -8 Tinh thần',
    },
  },
  predatory_pricing: {
    id: 'predatory_pricing',
    title: 'Tung Gói Giá Hủy diệt Đối thủ',
    subtitle: 'Predatory Pricing War',
    description:
      'Phá giá sâu trong 2 quý để hút khách từ đối thủ AI, nhưng ARPU giảm mạnh và đốt tiền tăng vọt.',
    oneTimeCost: 25_000,
    riskLevel: 'high',
    tags: [
      '+38% Người dùng',
      '-12% Doanh thu mọi đối thủ',
      '-30% ARPU & +$18K Burn trong 2 quý',
    ],
  },
  enterprise_whale_bet: {
    id: 'enterprise_whale_bet',
    title: 'Ký Hợp đồng Độc quyền Tập đoàn',
    subtitle: 'Enterprise Whale Bet',
    description:
      'Đấu thầu gói độc quyền giá trị lớn (cần SP ≥ 40). Thắng sẽ bội thu; trượt sẽ vắt kiệt đội ngũ.',
    oneTimeCost: 15_000,
    riskLevel: 'high',
    tags: ['Yêu cầu SP ≥ 40', 'Thưởng tiền mặt & ARPU'],
    gamble: {
      successChance: 0.65,
      successLabel: '+$200K Tiền mặt ngay, +18% ARPU định kỳ',
      failureLabel: 'Kiệt sức: -16 Tinh thần, -4 Chất lượng SP',
    },
  },
  founder_stunt_pr: {
    id: 'founder_stunt_pr',
    title: 'Chiến dịch PR Gây tranh cãi',
    subtitle: 'Controversial Founder Stunt',
    description:
      'Phát ngôn sốc trên mạng xã hội với chi phí gần như 0: hoặc viral bùng nổ, hoặc khủng hoảng truyền thông.',
    oneTimeCost: 4_000,
    riskLevel: 'extreme',
    tags: ['Siêu rẻ', 'Ảnh hưởng CMO/CFO nếu thua'],
    gamble: {
      successChance: 0.56,
      successLabel: '+35% Người dùng, +0.5x Định giá (+$10K nếu Runway < 6T)',
      failureLabel: 'Khủng hoảng PR: -14 Tinh thần (-12 nếu RW < 6T), -18 Loyalty CMO/CFO',
    },
  },
  hardcore_layoffs: {
    id: 'hardcore_layoffs',
    title: 'Tái cấu trúc & Cắt giảm Nhân sự Sốc',
    subtitle: 'Hardcore Layoffs',
    description:
      'Cắt giảm mạnh nhân sự để cứu dòng tiền ngay lập tức; hiệu quả cứu nguy cao hơn khi Runway < 6 tháng.',
    oneTimeCost: 0,
    riskLevel: 'high',
    tags: ['-30% Burn nền (-35% nếu Runway < 6T)', '+$25K-$35K Tiết kiệm', '-18/-22 Tinh thần', '-4/-6 Chất lượng SP'],
  },
  aggressive_data_monetization: {
    id: 'aggressive_data_monetization',
    title: 'Khai thác Dữ liệu Thương mại Hóa Sớm',
    subtitle: 'Aggressive Data Monetization',
    description:
      'Bán gói dữ liệu phân tích nâng cao (đặc thù SaaS/AI & Commerce); có rủi ro phản ứng về quyền riêng tư.',
    oneTimeCost: 10_000,
    riskLevel: 'high',
    industryFilter: ['saas_ai', 'commerce'],
    tags: ['Đặc thù SaaS/AI & Commerce', 'Tăng doanh thu quý'],
    gamble: {
      successChance: 0.65,
      successLabel: '+40% Doanh thu quý ngay (+$15K nếu Runway < 6T)',
      failureLabel: 'Lùm xùm riêng tư: -22% Người dùng (-16% nếu RW < 6T), -10 Tinh thần',
    },
  },
  regulatory_arbitrage: {
    id: 'regulatory_arbitrage',
    title: 'Lách khe Pháp lý Sandbox',
    subtitle: 'Regulatory Arbitrage',
    description:
      'Triển khai sản phẩm trước khi hành lang pháp lý hoàn thiện (FinTech & EdTech/Health); CFO giúp giảm mạnh rủi ro.',
    oneTimeCost: 12_000,
    riskLevel: 'extreme',
    industryFilter: ['fintech', 'edtech_health'],
    tags: ['Đặc thù FinTech & EdTech/Health', 'Mở rộng siêu tốc'],
    gamble: {
      successChance: 0.6,
      successLabel: '+40% Người dùng, +0.6x Định giá',
      failureLabel: 'Thanh tra phạt -$55K Tiền mặt, -10 Tinh thần',
    },
  },
  poach_rival_squad: {
    id: 'poach_rival_squad',
    title: 'Chiêu mộ Nhóm Cốt lõi Đối thủ',
    subtitle: 'Rival Squad Raid',
    description:
      'Săn trực tiếp nhóm kỹ sư & sản phẩm chủ lực của đối thủ dẫn đầu; có CMO/CTO giúp tăng mạnh tỷ lệ thành công.',
    oneTimeCost: 24_000,
    riskLevel: 'high',
    tags: ['Cần đối thủ còn hoạt động', 'CMO/CTO tăng tỷ lệ thắng', 'Rủi ro bị phản công'],
    gamble: {
      successChance: 0.58,
      successLabel:
        '+7 Chất lượng SP, +10% Users, -12% DT & -3 SP đối thủ đầu, +6 Loyalty CTO',
      failureLabel:
        '-$18K Tiền mặt, -8 Tinh thần, -10 Loyalty CMO, +6% DT đối thủ đầu',
    },
  },
  debt_for_speed_sprint: {
    id: 'debt_for_speed_sprint',
    title: 'Cắt góc Kỹ thuật để Chạy nước rút',
    subtitle: 'Tech-Debt Blitz',
    description:
      'Bỏ qua kiểm thử & tái cấu trúc để tung gói thương mại gấp; có CTO giúp giảm rủi ro nhưng tích lũy nợ kỹ thuật.',
    oneTimeCost: 12_000,
    riskLevel: 'high',
    tags: ['+14/+18 Nợ kỹ thuật', 'Ảnh hưởng Loyalty CTO', 'Tăng tốc Users & ARPU'],
    gamble: {
      successChance: 0.62,
      successLabel: '+18% Người dùng, +5% ARPU, +14 Nợ kỹ thuật, -8 Loyalty CTO',
      failureLabel: '-6 Tinh thần, -4 Chất lượng SP, +18 Nợ kỹ thuật, -14 Loyalty CTO',
    },
  },
  cfo_structured_credit: {
    id: 'cfo_structured_credit',
    title: 'Hạn mức Tín dụng Vốn lưu động',
    subtitle: 'CFO Working-Capital Line',
    description:
      'Mở hạn mức tín dụng ngắn hạn không pha loãng cổ phần (cần có CFO hoặc đã gọi ít nhất 1 vòng vốn).',
    oneTimeCost: 6_000,
    riskLevel: 'high',
    tags: ['Cần CFO hoặc ≥ 1 vòng vốn', 'Không pha loãng CP', 'CFO & Bùng nổ Vốn tăng tỷ lệ'],
    gamble: {
      successChance: 0.6,
      successLabel: '+$85K Tiền mặt, +$4K Burn nền, +8 Loyalty CFO',
      failureLabel: '+$12K Chi phí quý, -6 Tinh thần, -12 Loyalty CFO',
    },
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

export const WILDCARD_ACTION_IDS: ActionId[] = [
  'gray_hat_viral',
  'all_in_ai_pivot',
  'predatory_pricing',
  'enterprise_whale_bet',
  'founder_stunt_pr',
  'hardcore_layoffs',
  'aggressive_data_monetization',
  'regulatory_arbitrage',
  'poach_rival_squad',
  'debt_for_speed_sprint',
  'cfo_structured_credit',
];

export function pickQuarterlyWildcards(
  industry: IndustryId,
  count = 3,
  rng: () => number = Math.random,
): ActionId[] {
  const eligible = WILDCARD_ACTION_IDS.filter((id) => {
    const filter = ACTION_DEFINITIONS[id].industryFilter;
    return !filter || filter.includes(industry);
  });
  const pool = [...eligible];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function getEffectiveGambleInfo(
  def: ActionDefinition,
  state: GameState,
): EffectiveGambleInfo | undefined {
  if (!def.gamble) return undefined;
  const executives = state.executives ?? [];
  const hasCto = executives.some((e) => e.role === 'CTO');
  const hasCmo = executives.some((e) => e.role === 'CMO');
  const hasCfo = executives.some((e) => e.role === 'CFO');
  const runway = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  const isLowRunway = runway < LOW_RUNWAY_WARNING_MONTHS;

  let bonus = 0;
  let bonusLabel: string | undefined;

  if (def.id === 'all_in_ai_pivot') {
    if (hasCto) {
      bonus += 0.15;
      bonusLabel = '+15% từ CTO';
    }
    if (isLowRunway) {
      bonus += 0.1;
      bonusLabel = bonusLabel ? `${bonusLabel}, +10% cứu nguy` : '+10% tập trung cứu nguy';
    }
  } else if (def.id === 'regulatory_arbitrage') {
    if (hasCfo) {
      bonus += 0.2;
      bonusLabel = '+20% từ CFO';
    }
    if (isLowRunway) {
      bonus += 0.12;
      bonusLabel = bonusLabel ? `${bonusLabel}, +12% cứu nguy` : '+12% tập trung cứu nguy';
    }
  } else if (def.id === 'gray_hat_viral' || def.id === 'founder_stunt_pr') {
    if (hasCmo) {
      bonus += 0.08;
      bonusLabel = '+8% từ CMO';
    }
    if (isLowRunway) {
      bonus += 0.1;
      bonusLabel = bonusLabel ? `${bonusLabel}, +10% cứu nguy` : '+10% tập trung cứu nguy';
    }
  } else if (def.id === 'aggressive_data_monetization') {
    if (isLowRunway) {
      bonus += 0.12;
      bonusLabel = '+12% tập trung cứu nguy';
    }
  } else if (def.id === 'enterprise_whale_bet') {
    if (state.productScore >= 80) {
      bonus += 0.1;
      bonusLabel = '+10% từ SP ≥ 80';
    }
    if (isLowRunway && state.productScore >= 40) {
      bonus += 0.12;
      bonusLabel = bonusLabel ? `${bonusLabel}, +12% cứu nguy` : '+12% tập trung cứu nguy';
    }
  } else if (def.id === 'poach_rival_squad') {
    if (hasCmo) {
      bonus += 0.12;
      bonusLabel = '+12% từ CMO';
    }
    if (hasCto) {
      bonus += 0.08;
      bonusLabel = bonusLabel ? `${bonusLabel}, +8% từ CTO` : '+8% từ CTO';
    }
  } else if (def.id === 'debt_for_speed_sprint') {
    if (hasCto) {
      bonus += 0.14;
      bonusLabel = '+14% từ CTO';
    }
    if (isLowRunway) {
      bonus += 0.08;
      bonusLabel = bonusLabel ? `${bonusLabel}, +8% cứu nguy` : '+8% cứu nguy';
    }
  } else if (def.id === 'cfo_structured_credit') {
    if (hasCfo) {
      bonus += 0.18;
      bonusLabel = '+18% từ CFO';
    }
    if (state.marketSentiment === 'capital_boom') {
      bonus += 0.08;
      bonusLabel = bonusLabel ? `${bonusLabel}, +8% Bùng nổ Vốn` : '+8% Bùng nổ Vốn';
    }
    if (isLowRunway) {
      bonus += 0.1;
      bonusLabel = bonusLabel ? `${bonusLabel}, +10% cứu nguy` : '+10% cứu nguy';
    }
  }

  const effectiveChance = Math.max(
    0.05,
    Math.min(0.95, Number((def.gamble.successChance + bonus).toFixed(2))),
  );
  return {
    ...def.gamble,
    effectiveChance,
    bonusLabel,
  };
}

function formatShortUsd(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `$${Math.round(amount / 1_000)}K`;
}

export function hasDiminishingReturns(id: ActionId): boolean {
  return ACTION_ORDER.includes(id) && id !== 'fundraise';
}

export function getActionDiminishingMultiplier(streak: number): number {
  if (streak <= 0) return 1;
  if (streak === 1) return 0.72;
  if (streak === 2) return 0.38;
  return 0.16;
}

/**
 * Computes diminishing quality returns at high productScore (> 60) and
 * escalating R&D cost/morale fatigue when product_sprint is stacked consecutively.
 */
export function getProductSprintProfile(state: Pick<GameState, 'productScore' | 'actionStreaks'>): {
  cost: number;
  qualityMult: number;
  streakMult: number;
  moralePenalty: number;
} {
  const streak = Math.max(0, state.actionStreaks?.product_sprint ?? 0);
  const cost = streak === 0 ? 14_000 : streak === 1 ? 18_000 : 23_000;
  const qualityMult =
    state.productScore > 85
      ? 0.35
      : state.productScore > 75
        ? 0.5
        : state.productScore > 60
          ? 0.72
          : 1;
  return {
    cost,
    qualityMult,
    streakMult: getActionDiminishingMultiplier(streak),
    moralePenalty: 2 + Math.min(1, Math.floor(streak / 2)),
  };
}

export function computeGrowthCampaignForecast(state: GameState): {
  budget: number;
  effectiveCac: number;
  estimatedUsers: number;
} {
  const budget = ACTION_DEFINITIONS.growth_campaign.oneTimeCost;
  const effectiveCac = computeEffectiveCac(state);
  const { saturation } = computeMarketSaturation(state);
  const growthSaturationFactor = Math.max(0.08, saturation);
  const cmo = (state.executives ?? []).find((e) => e.role === 'CMO');
  const cmoBoost = 1 + (cmo ? cmo.power * 0.12 : 0);
  const streak = state.actionStreaks?.growth_campaign ?? 0;
  const dimMult = getActionDiminishingMultiplier(streak);
  const estimatedUsers = Math.max(
    1,
    Math.round(
      (budget / effectiveCac) * growthSaturationFactor * cmoBoost * dimMult,
    ),
  );
  return { budget, effectiveCac, estimatedUsers };
}

export function getAvailableActions(state: GameState): ActionAvailability[] {
  const isLowRunway =
    calculateRunwayMonths(state.cash, state.revenue, state.lastQuarterBurn) <
    LOW_RUNWAY_WARNING_MONTHS;
  const wildcardIds = (state.quarterlyWildcardActions ?? []).filter((id) => {
    const def = ACTION_DEFINITIONS[id];
    if (!def) return false;
    return !def.industryFilter || def.industryFilter.includes(state.industry);
  });

  const combinedOrder: ActionId[] = [];
  for (const id of [...ACTION_ORDER, ...wildcardIds]) {
    if (!combinedOrder.includes(id)) {
      combinedOrder.push(id);
    }
  }

  return combinedOrder.map((id) => {
    const def = ACTION_DEFINITIONS[id];
    const effectiveGamble = getEffectiveGambleInfo(def, state);
    const streak = state.actionStreaks?.[id] ?? 0;
    const isCoreSpamCard =
      id === 'product_sprint' ||
      id === 'b2b_sales' ||
      id === 'ops_optimization' ||
      id === 'growth_campaign' ||
      id === 'competitive_strike';
    const diminishingTag =
      streak >= 2 && isCoreSpamCard
        ? `Cảnh báo lặp ${streak + 1} quý: hiệu quả ${Math.round(getActionDiminishingMultiplier(streak) * 100)}% & đối thủ bắt bài (-doanh thu)`
        : streak >= 1 && hasDiminishingReturns(id)
          ? `Lặp ${streak + 1} quý: hiệu quả ${Math.round(getActionDiminishingMultiplier(streak) * 100)}%`
          : null;
    const withStreakTag = (tags: string[]) =>
      diminishingTag ? [...tags, diminishingTag] : tags;

    if (id === 'competitive_strike' || id === 'predatory_pricing' || id === 'poach_rival_squad') {
      const hasActiveCompetitor = (state.competitors ?? []).some(
        (c) => !c.isAcquired,
      );
      const lowRunwayPredatoryCost =
        id === 'predatory_pricing' && isLowRunway ? 12_000 : def.oneTimeCost;
      const tags =
        id === 'predatory_pricing' && isLowRunway
          ? [...def.tags, 'Runway < 6T: chi phí giảm còn $12K']
          : def.tags;
      return {
        definition: def,
        available: hasActiveCompetitor,
        reason: hasActiveCompetitor
          ? undefined
          : 'Bạn đã thâu tóm toàn bộ đối thủ trong ngành.',
        dynamicCost: lowRunwayPredatoryCost,
        dynamicTags: withStreakTag(tags),
        effectiveGamble,
      };
    }

    if (id === 'cfo_structured_credit') {
      const hasCfo = (state.executives ?? []).some((e) => e.role === 'CFO');
      const unlocked = hasCfo || state.fundingRound >= 1;
      return {
        definition: def,
        available: unlocked,
        reason: unlocked
          ? undefined
          : 'Cần có CFO hoặc đã hoàn tất ít nhất 1 vòng gọi vốn.',
        dynamicCost: def.oneTimeCost,
        dynamicTags: withStreakTag(def.tags),
        effectiveGamble,
      };
    }

    if (id === 'debt_for_speed_sprint') {
      const tags =
        state.techDebt >= 30
          ? [...def.tags, `Nợ kỹ thuật hiện tại: ${state.techDebt}/100`]
          : def.tags;
      return {
        definition: def,
        available: true,
        dynamicCost: def.oneTimeCost,
        dynamicTags: withStreakTag(tags),
        effectiveGamble,
      };
    }

    if (id === 'enterprise_whale_bet') {
      const unlocked = state.productScore >= 40;
      return {
        definition: def,
        available: unlocked,
        reason: unlocked
          ? undefined
          : 'Cần Chất lượng SP ≥ 40 để ký hợp đồng tập đoàn.',
        dynamicCost: def.oneTimeCost,
        dynamicTags: withStreakTag(def.tags),
        effectiveGamble,
      };
    }

    if (id === 'all_in_ai_pivot') {
      const lowRunwayCost = 30_000;
      return {
        definition: def,
        available: true,
        dynamicCost: isLowRunway ? lowRunwayCost : def.oneTimeCost,
        dynamicTags: withStreakTag(
          isLowRunway
            ? [...def.tags, `Runway < 6T: chi phí giảm còn ${formatShortUsd(lowRunwayCost)}`]
            : def.tags,
        ),
        effectiveGamble,
      };
    }

    if (id === 'product_sprint') {
      const profile = getProductSprintProfile(state);
      const sprintTags = [
        '+10 Chất lượng SP',
        'PLG khi SP ≥ 55',
        `-${profile.moralePenalty} Tinh thần`,
      ];
      if (profile.qualityMult < 1) {
        sprintTags.push(
          `SP > 60: hiệu quả R&D ${Math.round(profile.qualityMult * 100)}%`,
        );
      }
      if (profile.cost > def.oneTimeCost) {
        sprintTags.push(`Chi phí leo thang: ${formatShortUsd(profile.cost)}`);
      }
      return {
        definition: def,
        available: true,
        dynamicCost: profile.cost,
        dynamicTags: withStreakTag(sprintTags),
        effectiveGamble,
      };
    }

    if (id === 'growth_campaign') {
      const forecast = computeGrowthCampaignForecast(state);
      return {
        definition: def,
        available: true,
        dynamicCost: forecast.budget,
        dynamicTags: withStreakTag([
          `~+${forecast.estimatedUsers} Người dùng`,
          `CAC ~$${forecast.effectiveCac}/user`,
          '-2 Tinh thần',
        ]),
        effectiveGamble,
      };
    }

    if (id !== 'fundraise') {
      return {
        definition: def,
        available: true,
        dynamicCost: def.oneTimeCost,
        dynamicTags: withStreakTag(def.tags),
        effectiveGamble,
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
    const dynamicDilution = computeFundingDilution(state, state.fundingRound);
    const runwayMonths = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    const downRoundTags = [
      ...(runwayMonths < DOWN_ROUND_RUNWAY_MONTHS
        ? ['Down-round: pha loãng nặng']
        : []),
      ...(hasHardModeBurnScrutiny(state)
        ? ['Hard Scrutiny: Burn > 2.2x DT']
        : []),
    ];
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
        `-${dynamicDilution}% Cổ phần`,
        `+${nextRound.valuationMultiplierBonus}x Bội số định giá`,
        `+${formatShortUsd(nextRound.baseBurnIncrease)} Burn nền`,
        ...downRoundTags,
      ],
    };
  });
}
