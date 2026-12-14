import type { ExitWaterfall, FundingRoundRecord } from './types.js';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeExitWaterfall(
  grossExitValue: number,
  founderEquityPct: number,
  fundingRounds: FundingRoundRecord[] = [],
): ExitWaterfall {
  const safeExit = Math.max(0, Math.round(grossExitValue));
  const safeFounderPct = clamp(founderEquityPct, 0, 100);
  const totalDebt = fundingRounds.reduce(
    (sum, r) => sum + Math.max(0, r.convertibleDebt),
    0,
  );
  const debtRepayment = Math.min(safeExit, totalDebt);
  const afterDebt = Math.max(0, safeExit - debtRepayment);

  const totalPrefClaim = fundingRounds.reduce(
    (sum, r) =>
      sum + Math.max(0, Math.round(r.cashRaised * r.liquidationPreferenceMultiple)),
    0,
  );
  const investorCommonPct = Math.max(0, (100 - safeFounderPct) / 100);
  const investorProRata = Math.round(afterDebt * investorCommonPct);

  let investorPreferencePayout = 0;
  let remainingCommonPool = afterDebt;
  let founderPayout = Math.round(afterDebt * (safeFounderPct / 100));

  if (totalPrefClaim > investorProRata && totalPrefClaim > 0) {
    investorPreferencePayout = Math.min(afterDebt, totalPrefClaim);
    remainingCommonPool = Math.max(0, afterDebt - investorPreferencePayout);
    founderPayout = remainingCommonPool;
  }

  const investorTotalPayout = Math.max(0, safeExit - founderPayout);

  return {
    grossExitValue: safeExit,
    debtRepayment,
    investorPreferencePayout,
    remainingCommonPool,
    founderEquityPct: safeFounderPct,
    founderPayout,
    investorTotalPayout,
  };
}
