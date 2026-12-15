import type {
  ActionId,
  Competitor,
  DepartmentHeadcount,
  DifficultyLevel,
  EndgameReport,
  ExitTier,
  ExitWaterfall,
  FundingRoundRecord,
  GambleOutcome,
} from './types.js';
import { computeExitWaterfall } from './waterfall.js';

export const IPO_THRESHOLDS = {
  minAnnualizedRevenue: 1_600_000, // $400K/Q
  minValuation: 12_000_000,
  minProductScore: 70,
  minQuarterIfUnprofitable: 6,
  endgameIpoValuation: 16_000_000,
  endgameIpoQuarterlyRevenue: 450_000,
  endgameAcquisitionValuation: 5_500_000,
} as const;

export const HARD_EXIT_THRESHOLDS = {
  minAnnualizedRevenue: 2_000_000, // $500K/Q
  minValuation: 18_000_000,
  minProductScore: 75,
  minFounderEquity: 35,
  minMorale: 50,
  maxTechDebt: 45,
  endgameIpoValuation: 20_000_000,
  endgameIpoQuarterlyRevenue: 550_000,
  endgameIpoMinPayout: 4_000_000,
  endgameAcquisitionValuation: 7_500_000,
  endgameAcquisitionMinPayout: 1_500_000,
} as const;

export interface DifficultyConfig {
  id: DifficultyLevel;
  label: string;
  shortLabel: string;
  description: string;
  scalingTrapMult: number;
  burnEscalationMult: number;
  rivalPressureMult: number;
  compoundRiskMult: number;
  cacSaturationSlope: number;
  strictExit: boolean;
}

export const DIFFICULTY_CONFIG: Record<DifficultyLevel, DifficultyConfig> = {
  standard: {
    id: 'standard',
    label: 'Tiêu chuẩn (Standard)',
    shortLabel: 'Standard',
    description:
      'Cân bằng chuẩn mực: các cơ chế áp lực quy mô, đối thủ AI và rủi ro tích lũy ở mức vừa phải.',
    scalingTrapMult: 1.4,
    burnEscalationMult: 3.48,
    rivalPressureMult: 3.0,
    compoundRiskMult: 1.9,
    cacSaturationSlope: 0.9,
    strictExit: false,
  },
  hard: {
    id: 'hard',
    label: 'Khó (Hard)',
    shortLabel: 'Hard',
    description:
      'Độ khó cao: bẫy tăng trưởng nóng, đốt tiền leo thang, đối thủ ép giá/M&A và điều kiện Exit khắt khe (cổ phần & dòng tiền).',
    scalingTrapMult: 1.65,
    burnEscalationMult: 3.88,
    rivalPressureMult: 3.75,
    compoundRiskMult: 2.35,
    cacSaturationSlope: 2.3,
    strictExit: true,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatShortUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 999_950) {
    return `$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `$${Math.round(abs / 1_000)}K`;
  }
  return `$${Math.round(abs)}`;
}

// 1. Scaling Trap
export function computeScalingTrap(params: {
  prevUsers: number;
  newUsers: number;
  saturation: number;
  effectiveCac: number;
  grossMargin: number;
  opsCostFactor: number;
  preQuarterRunwayMonths: number;
  difficulty: DifficultyLevel;
}): { scalingCost: number; techDebtDelta: number; note: string | null } {
  const {
    prevUsers,
    newUsers,
    saturation,
    effectiveCac,
    grossMargin,
    opsCostFactor,
    preQuarterRunwayMonths,
    difficulty,
  } = params;

  const growthRatio = (newUsers - prevUsers) / Math.max(100, prevUsers);
  if (growthRatio <= 0.45) {
    return { scalingCost: 0, techDebtDelta: 0, note: null };
  }

  const cfg = DIFFICULTY_CONFIG[difficulty] ?? DIFFICULTY_CONFIG.standard;
  const excessRatio = growthRatio - 0.45;
  const satPressure = 1 + (1 - saturation) * 1.5;
  const marginFragility = 1 + Math.max(0, 0.7 - grossMargin);
  const runwayFragility = preQuarterRunwayMonths < 6 ? 1.25 : 1;

  const scalingCost = Math.round(
    excessRatio *
      Math.max(10_000, effectiveCac * 180) *
      satPressure *
      marginFragility *
      runwayFragility *
      opsCostFactor *
      cfg.scalingTrapMult,
  );
  const techDebtDelta = Math.min(
    18,
    Math.round(excessRatio * 16 * cfg.scalingTrapMult),
  );

  const note =
    scalingCost >= 5_000
      ? `Bẫy tăng trưởng nóng (+${Math.round(growthRatio * 100)}% user): +${formatShortUsd(scalingCost)} chi phí mở rộng & +${techDebtDelta} nợ kỹ thuật`
      : null;

  return { scalingCost, techDebtDelta, note };
}

// 2. Burn Escalation by Scale & Stage
export function computeBurnEscalation(params: {
  departments: DepartmentHeadcount;
  executivesCount: number;
  users: number;
  tam?: number;
  fundingRound: number;
  quarter: number;
  burnBias: number;
  cfoBurnFactor: number;
  difficulty: DifficultyLevel;
}): { escalationCost: number; note: string | null } {
  const {
    departments,
    executivesCount,
    users,
    tam = 60_000,
    fundingRound,
    quarter,
    burnBias,
    cfoBurnFactor,
    difficulty,
  } = params;

  const cfg = DIFFICULTY_CONFIG[difficulty] ?? DIFFICULTY_CONFIG.standard;
  const totalHeadcount =
    Math.max(0, departments.engineers) +
    Math.max(0, departments.sales) +
    Math.max(0, departments.ops) +
    Math.max(0, executivesCount);

  const coordOverhead =
    Math.max(0, totalHeadcount - 6) * 1_800 +
    Math.max(0, totalHeadcount - 11) * 2_800;
  const stageIndex = Math.max(fundingRound, Math.floor((quarter - 1) / 4));
  // Normalize user scale by industry TAM so high-volume/low-ARPU industries (e.g., Commerce) aren't over-penalized
  const normalizedUsers = Math.round(users * (60_000 / Math.max(30_000, tam)));
  const scaleOverhead = Math.round(
    Math.pow(Math.max(0, normalizedUsers - 940), 0.894) * 208 +
      Math.pow(Math.max(0, normalizedUsers - 2_800), 1.02) * 44 +
      stageIndex * 5_200 +
      executivesCount * 50_000,
  );

  const escalationCost = Math.round(
    (coordOverhead + scaleOverhead) *
      burnBias *
      cfoBurnFactor *
      cfg.burnEscalationMult,
  );

  const note =
    escalationCost >= 12_000
      ? `Áp lực quy mô (GĐ ${stageIndex + 1}, ${totalHeadcount} nhân sự): +${formatShortUsd(escalationCost)} burn vận hành`
      : null;

  return { escalationCost, note };
}

// 3. Active Rival Pressure
export function computeActiveRivalPressure(params: {
  competitors: Competitor[];
  playerGrowthRatio: number;
  playerPriceWar: boolean;
  playerProductScore: number;
  playerMorale: number;
  preQuarterRunwayMonths: number;
  cmoPower: number;
  difficulty: DifficultyLevel;
  acquiredRivalsCount?: number;
  b2bOrStrikeStacked?: boolean;
}): {
  extraRivalDrag: number;
  arpuPenaltyFactor: number;
  extraChurn: number;
  distressedRivalId: string | null;
  distressedDiscount: number;
  rivalReactions: Record<string, string>;
  note: string | null;
} {
  const {
    competitors,
    playerGrowthRatio,
    playerPriceWar,
    playerProductScore,
    playerMorale,
    preQuarterRunwayMonths,
    cmoPower,
    difficulty,
    acquiredRivalsCount = 0,
    b2bOrStrikeStacked = false,
  } = params;

  const cfg = DIFFICULTY_CONFIG[difficulty] ?? DIFFICULTY_CONFIG.standard;
  const activeRivals = competitors.filter((c) => !c.isAcquired);

  let rawExtraDrag = 0;
  let arpuPenaltyFactor = 1;
  let extraChurn = 0;
  let distressedRivalId: string | null = null;
  const distressedDiscount = difficulty === 'hard' ? 0.68 : 0.78;
  const rivalReactions: Record<string, string> = {};
  const reactiveNames: string[] = [];
  const rapidGrowthThreshold = difficulty === 'hard' ? 0.3 : 0.4;

  for (const rival of activeRivals) {
    if (
      rival.personality === 'aggressive' &&
      (playerPriceWar || playerGrowthRatio > rapidGrowthThreshold)
    ) {
      rawExtraDrag += 0.012 * cfg.rivalPressureMult;
      const candidatePenalty = playerPriceWar
        ? difficulty === 'hard'
          ? 0.88
          : 0.94
        : difficulty === 'hard'
          ? 0.93
          : 0.97;
      arpuPenaltyFactor = Math.min(arpuPenaltyFactor, candidatePenalty);
      rivalReactions[rival.id] =
        'Đáp trả phản công: ép giá & giành user';
      reactiveNames.push(rival.name);
    } else if (
      rival.personality === 'cautious' &&
      (playerProductScore < rival.productScore ||
        playerMorale < 5 ||
        (difficulty === 'hard' && b2bOrStrikeStacked))
    ) {
      extraChurn += 0.005 * cfg.rivalPressureMult;
      if (difficulty === 'hard' && b2bOrStrikeStacked) {
        arpuPenaltyFactor = Math.min(arpuPenaltyFactor, 0.95);
      }
      rivalReactions[rival.id] =
        'Lôi kéo khách hàng khi SP/tinh thần suy yếu hoặc B2B bị ép';
      reactiveNames.push(rival.name);
    } else if (
      rival.personality === 'deep_pocket' &&
      (preQuarterRunwayMonths < 4.5 ||
        (difficulty === 'hard' && (playerMorale < 40 || acquiredRivalsCount >= 1)))
    ) {
      if (!distressedRivalId && preQuarterRunwayMonths < 4.5) {
        distressedRivalId = rival.id;
      }
      if (difficulty === 'hard' && acquiredRivalsCount >= 1) {
        extraChurn += 0.018;
        arpuPenaltyFactor = Math.min(arpuPenaltyFactor, 0.9);
        rivalReactions[rival.id] =
          'Liên minh phòng thủ chống thâu tóm: ép giá & giữ khách';
      } else {
        rivalReactions[rival.id] =
          'Chuẩn bị thâu tóm giá chiết khấu khi thanh khoản mỏng';
      }
      reactiveNames.push(rival.name);
    }
  }

  const cmoMitigation = cmoPower > 0 ? Math.max(0.25, 1 - cmoPower * 0.25) : 1;
  const extraRivalDrag = rawExtraDrag * cmoMitigation;

  const note =
    reactiveNames.length > 0
      ? `Đối thủ phản ứng (${reactiveNames.slice(0, 2).join(', ')}): tăng ép thị phần/giá`
      : null;

  return {
    extraRivalDrag,
    arpuPenaltyFactor,
    extraChurn,
    distressedRivalId,
    distressedDiscount,
    rivalReactions,
    note,
  };
}

// 4. Compound Risk & Consequence Chains
export function computeCompoundRisk(params: {
  currentTechDebt: number;
  actionsTaken: ActionId[];
  gambleOutcomes: GambleOutcome[];
  users: number;
  ctoPower: number;
  engCount: number;
  morale: number;
  scalingTechDebtDelta: number;
  difficulty: DifficultyLevel;
}): {
  nextTechDebt: number;
  extraProductDecay: number;
  extraMoraleChurn: number;
  shouldQueueTechDebtOutage: boolean;
  shouldQueueLayoffExodus: boolean;
  notes: string[];
} {
  const {
    currentTechDebt,
    actionsTaken,
    gambleOutcomes,
    users,
    ctoPower,
    engCount,
    morale,
    scalingTechDebtDelta,
    difficulty,
  } = params;

  const cfg = DIFFICULTY_CONFIG[difficulty] ?? DIFFICULTY_CONFIG.standard;
  let debtDelta = scalingTechDebtDelta;

  for (const actionId of actionsTaken) {
    if (actionId === 'gray_hat_viral') debtDelta += 8;
    else if (actionId === 'hardcore_layoffs') debtDelta += 10;
    else if (actionId === 'aggressive_data_monetization') debtDelta += 6;
    else if (actionId === 'regulatory_arbitrage') debtDelta += 6;
    else if (actionId === 'all_in_ai_pivot') {
      const outcome = gambleOutcomes.find(
        (g) => g.actionId === 'all_in_ai_pivot',
      );
      debtDelta += outcome && !outcome.success ? 8 : 4;
    } else if (actionId === 'product_sprint') {
      debtDelta -= 10 + ctoPower * 2;
    } else if (actionId === 'ops_optimization') {
      debtDelta -= 4;
    }
  }

  if (users > 2_000 && !actionsTaken.includes('product_sprint')) {
    debtDelta += 3;
  }
  debtDelta -= ctoPower * 2 + (engCount >= 5 ? 2 : 0);

  const nextTechDebt = clamp(Math.round(currentTechDebt + debtDelta), 0, 100);
  const extraProductDecay =
    nextTechDebt >= 30
      ? Math.max(
          1,
          Math.round(((nextTechDebt - 20) / 15) * cfg.compoundRiskMult),
        )
      : 0;
  const extraMoraleChurn =
    morale < 45 ? ((45 - morale) / 100) * 0.004 * cfg.compoundRiskMult : 0;

  const outageThreshold = difficulty === 'hard' ? 50 : 65;
  const shouldQueueTechDebtOutage = nextTechDebt >= outageThreshold;
  const shouldQueueLayoffExodus =
    actionsTaken.includes('hardcore_layoffs') && morale < 55;

  const notes: string[] = [];
  if (extraProductDecay > 0) {
    notes.push(
      `Nợ kỹ thuật (${nextTechDebt}/100) bào mòn -${extraProductDecay} Chất lượng SP`,
    );
  }
  if (extraMoraleChurn > 0) {
    notes.push(
      `Tinh thần thấp (${morale}/100) làm tăng +${(extraMoraleChurn * 100).toFixed(1)}% churn`,
    );
  }

  return {
    nextTechDebt,
    extraProductDecay,
    extraMoraleChurn,
    shouldQueueTechDebtOutage,
    shouldQueueLayoffExodus,
    notes,
  };
}

// 5. Strict Exit Criteria (IPO & Endgame)
export interface IpoCriterion {
  label: string;
  met: boolean;
  currentText: string;
}

export function getIpoCriteria(state: {
  difficulty?: DifficultyLevel;
  revenue: number;
  valuation: number;
  productScore: number;
  lastQuarterBurn: number;
  quarter: number;
  equity: number;
  morale: number;
  techDebt?: number;
}): { criteria: IpoCriterion[]; eligible: boolean } {
  const difficulty = state.difficulty ?? 'standard';
  const annualizedRevenue = state.revenue * 4;
  const techDebt = state.techDebt ?? 0;

  if (difficulty === 'hard') {
    const criteria: IpoCriterion[] = [
      {
        label: `Doanh thu quy năm (ARR) ≥ ${formatShortUsd(HARD_EXIT_THRESHOLDS.minAnnualizedRevenue)}`,
        met: annualizedRevenue >= HARD_EXIT_THRESHOLDS.minAnnualizedRevenue,
        currentText: `${formatShortUsd(annualizedRevenue)} / ${formatShortUsd(HARD_EXIT_THRESHOLDS.minAnnualizedRevenue)}`,
      },
      {
        label: `Định giá công ty ≥ ${formatShortUsd(HARD_EXIT_THRESHOLDS.minValuation)}`,
        met: state.valuation >= HARD_EXIT_THRESHOLDS.minValuation,
        currentText: `${formatShortUsd(state.valuation)} / ${formatShortUsd(HARD_EXIT_THRESHOLDS.minValuation)}`,
      },
      {
        label: `Chất lượng sản phẩm ≥ ${HARD_EXIT_THRESHOLDS.minProductScore}`,
        met: state.productScore >= HARD_EXIT_THRESHOLDS.minProductScore,
        currentText: `${state.productScore}/100`,
      },
      {
        label: 'Dòng tiền dương (Doanh thu ≥ Burn quý)',
        met: state.revenue >= state.lastQuarterBurn,
        currentText:
          state.revenue >= state.lastQuarterBurn ? 'Có lãi' : 'Đang đốt tiền',
      },
      {
        label: `Cổ phần Founder ≥ ${HARD_EXIT_THRESHOLDS.minFounderEquity}%`,
        met: state.equity >= HARD_EXIT_THRESHOLDS.minFounderEquity,
        currentText: `${state.equity}% / ${HARD_EXIT_THRESHOLDS.minFounderEquity}%`,
      },
      {
        label: `Vận hành khỏe (Tinh thần ≥ ${HARD_EXIT_THRESHOLDS.minMorale}, Nợ KT ≤ ${HARD_EXIT_THRESHOLDS.maxTechDebt})`,
        met:
          state.morale >= HARD_EXIT_THRESHOLDS.minMorale &&
          techDebt <= HARD_EXIT_THRESHOLDS.maxTechDebt,
        currentText: `Morale ${state.morale} · Nợ KT ${techDebt}`,
      },
    ];
    return { criteria, eligible: criteria.every((c) => c.met) };
  }

  const isCashflowPositiveOrMature =
    state.revenue >= state.lastQuarterBurn ||
    state.quarter >= IPO_THRESHOLDS.minQuarterIfUnprofitable;

  const criteria: IpoCriterion[] = [
    {
      label: `Doanh thu quy năm (ARR) ≥ ${formatShortUsd(IPO_THRESHOLDS.minAnnualizedRevenue)}`,
      met: annualizedRevenue >= IPO_THRESHOLDS.minAnnualizedRevenue,
      currentText: `${formatShortUsd(annualizedRevenue)} / ${formatShortUsd(IPO_THRESHOLDS.minAnnualizedRevenue)}`,
    },
    {
      label: `Định giá công ty ≥ ${formatShortUsd(IPO_THRESHOLDS.minValuation)}`,
      met: state.valuation >= IPO_THRESHOLDS.minValuation,
      currentText: `${formatShortUsd(state.valuation)} / ${formatShortUsd(IPO_THRESHOLDS.minValuation)}`,
    },
    {
      label: `Chất lượng sản phẩm ≥ ${IPO_THRESHOLDS.minProductScore}`,
      met: state.productScore >= IPO_THRESHOLDS.minProductScore,
      currentText: `${state.productScore}/100`,
    },
    {
      label: `Dòng tiền dương hoặc từ Quý ${IPO_THRESHOLDS.minQuarterIfUnprofitable} trở đi`,
      met: isCashflowPositiveOrMature,
      currentText: `Quý ${state.quarter} · ${state.revenue >= state.lastQuarterBurn ? 'Có lãi' : 'Đang đốt tiền'}`,
    },
  ];
  return { criteria, eligible: criteria.every((c) => c.met) };
}

export function evaluateForcedAcquisitionExit(params: {
  dealAmount: number;
  equity: number;
  fundingRounds: FundingRoundRecord[];
  finalRevenue: number;
  initialRevenue: number;
  quartersSurvived: number;
  exitTitle?: string;
  exitSummary?: string;
  failureSummary?: string;
}): EndgameReport {
  if (!Number.isFinite(params.dealAmount) || params.dealAmount < 0) {
    throw new Error('Giá trị thương vụ M&A không hợp lệ.');
  }
  const exitConsideration = Math.round(params.dealAmount);
  const waterfall = computeExitWaterfall(
    exitConsideration,
    params.equity,
    params.fundingRounds,
  );
  const revenueGrowthMultiple = Number(
    (params.finalRevenue / Math.max(1, params.initialRevenue)).toFixed(1),
  );
  const annualizedRevenue = params.finalRevenue * 4;

  if (waterfall.founderPayout <= 0) {
    return {
      victory: false,
      failureReason: 'waterfall_wipeout',
      failureSummary:
        params.failureSummary ??
        `Dù đạt giá trị thương vụ ${formatShortUsd(exitConsideration)}, toàn bộ tiền Exit đã bị trả nợ Convertible Note và Liquidation Preference. Founder thực nhận $0!`,
      valuation: exitConsideration,
      founderPayout: 0,
      finalRevenue: params.finalRevenue,
      annualizedRevenue,
      revenueGrowthMultiple,
      quartersSurvived: params.quartersSurvived,
      waterfall,
      isForcedExit: true,
    };
  }

  return {
    victory: true,
    exitTier: 'acquisition',
    exitTitle: params.exitTitle ?? 'M&A — Thương vụ bán lại giá trị cao',
    exitSummary:
      params.exitSummary ??
      `Bạn đã chấp nhận thương vụ thâu tóm trị giá ${formatShortUsd(exitConsideration)}, mang lại khoản thoái vốn cho nhà sáng lập sau phân bổ Exit Waterfall.`,
    valuation: exitConsideration,
    founderPayout: waterfall.founderPayout,
    finalRevenue: params.finalRevenue,
    annualizedRevenue,
    revenueGrowthMultiple,
    quartersSurvived: params.quartersSurvived,
    waterfall,
    isForcedExit: true,
  };
}

export function evaluateEndgameExit(params: {
  difficulty: DifficultyLevel;
  finalRevenue: number;
  initialRevenue: number;
  valuation: number;
  productScore: number;
  equity: number;
  lastQuarterBurn: number;
  morale: number;
  techDebt?: number;
  quartersSurvived: number;
  waterfall: ExitWaterfall;
  forcedTier?: ExitTier;
}): EndgameReport {
  const {
    difficulty,
    finalRevenue,
    initialRevenue,
    valuation,
    productScore,
    equity,
    lastQuarterBurn,
    morale,
    techDebt = 0,
    quartersSurvived,
    waterfall,
    forcedTier,
  } = params;

  const revenueGrowthMultiple = Number(
    (finalRevenue / Math.max(1, initialRevenue)).toFixed(1),
  );
  const annualizedRevenue = finalRevenue * 4;
  const founderPayout = waterfall.founderPayout;

  if (founderPayout <= 0) {
    return {
      victory: false,
      failureReason: 'waterfall_wipeout',
      failureSummary: `Dù đạt định giá ${formatShortUsd(valuation)}, toàn bộ giá trị Exit đã bị trả nợ Convertible Note và Liquidation Preference. Founder thực nhận $0!`,
      valuation,
      founderPayout: 0,
      finalRevenue,
      annualizedRevenue,
      revenueGrowthMultiple,
      quartersSurvived,
      waterfall,
      ...(forcedTier ? { isForcedExit: true } : {}),
    };
  }

  if (forcedTier) {
    const forcedCopy: Record<ExitTier, { title: string; summary: string }> = {
      ipo: {
        title: 'IPO — Niêm yết đại chúng thành công',
        summary:
          'Doanh thu bùng nổ cùng chất lượng sản phẩm vượt trội đưa công ty lên sàn chứng khoán với định giá hàng chục triệu USD!',
      },
      acquisition: {
        title: 'M&A — Thương vụ bán lại giá trị cao',
        summary:
          'Một tập đoàn công nghệ lớn đã thâu tóm startup của bạn, mang lại khoản thoái vốn hấp dẫn cho nhà sáng lập.',
      },
      sme: {
        title: 'SME — Công ty vừa và nhỏ bền vững',
        summary:
          'Startup của bạn trụ vững hết 16 quý, bảo toàn giá trị cho nhà sáng lập và vận hành độc lập ở quy mô SME (chưa đạt ngưỡng M&A/IPO).',
      },
    };
    return {
      victory: true,
      exitTier: forcedTier,
      exitTitle: forcedCopy[forcedTier].title,
      exitSummary: forcedCopy[forcedTier].summary,
      valuation,
      founderPayout,
      finalRevenue,
      annualizedRevenue,
      revenueGrowthMultiple,
      quartersSurvived,
      waterfall,
      isForcedExit: true,
    };
  }

  let exitTier: ExitTier = 'sme';
  let exitTitle = 'SME — Công ty vừa và nhỏ bền vững';
  let exitSummary =
    'Startup của bạn trụ vững hết 16 quý, bảo toàn giá trị cho nhà sáng lập và vận hành độc lập ở quy mô SME (chưa đạt ngưỡng M&A/IPO).';

  const ipoEligibility = getIpoCriteria({
    difficulty,
    revenue: finalRevenue,
    valuation,
    productScore,
    lastQuarterBurn,
    quarter: quartersSurvived,
    equity,
    morale,
    techDebt,
  });

  const qualifiesIpo =
    ipoEligibility.eligible &&
    (difficulty === 'hard'
      ? valuation >= HARD_EXIT_THRESHOLDS.endgameIpoValuation &&
        finalRevenue >= HARD_EXIT_THRESHOLDS.endgameIpoQuarterlyRevenue &&
        founderPayout >= HARD_EXIT_THRESHOLDS.endgameIpoMinPayout
      : valuation >= IPO_THRESHOLDS.endgameIpoValuation &&
        finalRevenue >= IPO_THRESHOLDS.endgameIpoQuarterlyRevenue);

  const qualifiesAcquisition =
    difficulty === 'hard'
      ? valuation >= HARD_EXIT_THRESHOLDS.endgameAcquisitionValuation &&
        founderPayout >= HARD_EXIT_THRESHOLDS.endgameAcquisitionMinPayout
      : valuation >= IPO_THRESHOLDS.endgameAcquisitionValuation;

  if (qualifiesIpo) {
    exitTier = 'ipo';
    exitTitle = 'IPO — Niêm yết đại chúng thành công';
    exitSummary =
      'Doanh thu bùng nổ cùng chất lượng sản phẩm vượt trội đưa công ty lên sàn chứng khoán với định giá hàng chục triệu USD!';
  } else if (qualifiesAcquisition) {
    exitTier = 'acquisition';
    exitTitle = 'M&A — Thương vụ bán lại giá trị cao';
    exitSummary =
      'Một tập đoàn công nghệ lớn đã thâu tóm startup của bạn, mang lại khoản thoái vốn hấp dẫn cho nhà sáng lập.';
  } else if (difficulty === 'hard' && finalRevenue < lastQuarterBurn) {
    return {
      victory: false,
      failureReason: 'unprofitable_exit',
      failureSummary:
        'Chế độ Hard: kết thúc 16 quý nhưng doanh thu chưa đạt ngưỡng tự chủ dòng tiền (>= 100% Burn) và chưa đủ chuẩn M&A/IPO.',
      valuation,
      founderPayout: 0,
      finalRevenue,
      annualizedRevenue,
      revenueGrowthMultiple,
      quartersSurvived,
    };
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
    quartersSurvived,
    waterfall,
  };
}
