import { MAX_VALUATION } from './constants.js';
import type {
  IpoAccountingSummary,
  IpoOfferingOptions,
  IpoStrategy,
} from './types.js';

export const IPO_UNDERWRITING_FEE_RATE = 0.07;

export const IPO_DEFAULT_PRIMARY_PCT: Record<IpoStrategy, number> = {
  conservative: 10,
  ambitious: 14,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

/**
 * Validates and resolves IPO offering parameters with backward-compatible defaults.
 */
export function resolveIpoOffering(
  strategy: IpoStrategy,
  offering?: IpoOfferingOptions,
): Required<IpoOfferingOptions> {
  const primaryPct = offering?.primaryPct ?? IPO_DEFAULT_PRIMARY_PCT[strategy];
  const secondarySalePct = offering?.secondarySalePct ?? 0;
  const underwritingFeeRate =
    offering?.underwritingFeeRate ?? IPO_UNDERWRITING_FEE_RATE;

  if (
    typeof primaryPct !== 'number' ||
    !Number.isFinite(primaryPct) ||
    primaryPct < 0 ||
    primaryPct > 50
  ) {
    throw new Error('Tỷ lệ phát hành mới (Primary) IPO không hợp lệ (0%–50%).');
  }
  if (
    typeof secondarySalePct !== 'number' ||
    !Number.isFinite(secondarySalePct) ||
    secondarySalePct < 0 ||
    secondarySalePct > 100
  ) {
    throw new Error('Tỷ lệ bán thứ cấp (Secondary) IPO không hợp lệ (0%–100%).');
  }
  if (
    typeof underwritingFeeRate !== 'number' ||
    !Number.isFinite(underwritingFeeRate) ||
    underwritingFeeRate < 0 ||
    underwritingFeeRate > 0.25
  ) {
    throw new Error('Phí bảo lãnh phát hành IPO không hợp lệ (0%–25%).');
  }

  return {
    primaryPct: round2(primaryPct),
    secondarySalePct: round2(secondarySalePct),
    underwritingFeeRate,
  };
}

/**
 * Computes pure IPO accounting:
 * - Primary proceeds (net of underwriting fee) enter company cash.
 * - Secondary proceeds (net of underwriting fee) go to Founder personal cash.
 * - Post-money market cap and retained equity are never treated as cash.
 * - Cap table applies multiplicative primary dilution and sums to 100.00%.
 */
export function computeIpoAccounting(params: {
  preMoneyValuation: number;
  companyCashBefore: number;
  founderCashBefore: number;
  preFounderEquityPct: number;
  strategy: IpoStrategy;
  offering?: IpoOfferingOptions;
}): IpoAccountingSummary {
  const resolved = resolveIpoOffering(params.strategy, params.offering);
  const safePreMoney = clamp(
    Math.round(params.preMoneyValuation),
    0,
    MAX_VALUATION,
  );
  const p = resolved.primaryPct / 100;
  const s = resolved.secondarySalePct / 100;

  const postMoneyValuation =
    p > 0
      ? clamp(Math.round(safePreMoney / (1 - p)), 0, MAX_VALUATION)
      : safePreMoney;

  const preFounderPct = round2(clamp(params.preFounderEquityPct, 0, 100));
  const preInvestorPct = round2(100 - preFounderPct);
  const publicPrimaryPct = resolved.primaryPct;
  const investorPct = round2(preInvestorPct * (1 - p));
  const founderPostPrimaryPct = round2(
    Math.max(0, 100 - investorPct - publicPrimaryPct),
  );
  const publicSecondaryPct = round2(founderPostPrimaryPct * s);
  const founderPct = round2(
    Math.max(0, founderPostPrimaryPct - publicSecondaryPct),
  );
  const publicPct = round2(publicPrimaryPct + publicSecondaryPct);

  const grossPrimaryProceeds =
    p > 0 ? Math.max(0, postMoneyValuation - safePreMoney) : 0;
  const primaryUnderwritingFee = Math.round(
    grossPrimaryProceeds * resolved.underwritingFeeRate,
  );
  const netPrimaryProceeds = Math.max(
    0,
    grossPrimaryProceeds - primaryUnderwritingFee,
  );

  const grossSecondaryProceeds =
    publicSecondaryPct > 0
      ? Math.round(postMoneyValuation * (publicSecondaryPct / 100))
      : 0;
  const secondaryUnderwritingFee = Math.round(
    grossSecondaryProceeds * resolved.underwritingFeeRate,
  );
  const netSecondaryProceeds = Math.max(
    0,
    grossSecondaryProceeds - secondaryUnderwritingFee,
  );

  const totalUnderwritingFee = primaryUnderwritingFee + secondaryUnderwritingFee;
  const companyCashBefore = Math.round(params.companyCashBefore);
  const founderCashBefore = Math.round(params.founderCashBefore);
  const companyCashAfter = companyCashBefore + netPrimaryProceeds;
  const founderCashAfter = founderCashBefore + netSecondaryProceeds;
  const founderRetainedEquityValue = Math.round(
    postMoneyValuation * (founderPct / 100),
  );

  return {
    strategy: params.strategy,
    primaryPct: resolved.primaryPct,
    secondarySalePct: resolved.secondarySalePct,
    underwritingFeeRate: resolved.underwritingFeeRate,
    preMoneyValuation: safePreMoney,
    postMoneyValuation,
    grossPrimaryProceeds,
    primaryUnderwritingFee,
    netPrimaryProceeds,
    grossSecondaryProceeds,
    secondaryUnderwritingFee,
    netSecondaryProceeds,
    totalUnderwritingFee,
    companyCashBefore,
    companyCashAfter,
    founderCashBefore,
    founderCashAfter,
    founderRetainedEquityValue,
    capTable: {
      preFounderPct,
      preInvestorPct,
      founderPct,
      investorPct,
      publicPrimaryPct,
      publicSecondaryPct,
      publicPct,
    },
  };
}
