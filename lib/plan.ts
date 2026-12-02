export type PlanTier = "light" | "balanced" | "fast";

export interface IponPlan {
  id: PlanTier;
  dailyAmount: number;
  incomePct: number;
  remainingToFund: number;
  daysNeeded: number;
  finishesBeforeDue: boolean;
  recommended: boolean;
}

export interface FundingProgress {
  savedAmount: number;
  targetAmount: number;
  remainingAmount: number;
  fundedPct: number;
}

export function calculateFundingProgress(
  savedAmount: number,
  targetAmount: number
): FundingProgress {
  const safeTarget = Math.max(1, Math.round(targetAmount));
  const safeSaved = Math.max(0, Math.min(safeTarget, Math.round(savedAmount)));
  const remainingAmount = Math.max(0, safeTarget - safeSaved);
  const fundedPct = Math.round((safeSaved / safeTarget) * 100);

  return {
    savedAmount: safeSaved,
    targetAmount: safeTarget,
    remainingAmount,
    fundedPct,
  };
}

export function buildIponPlans(params: {
  targetRedeemAmount: number;
  savedAmount: number;
  dailyIncome: number;
  daysLeft: number;
}): IponPlan[] {
  const safeIncome = Math.max(1, params.dailyIncome);
  const remaining = Math.max(0, params.targetRedeemAmount - params.savedAmount);
  const safeDaysLeft = Math.max(1, params.daysLeft);

  const presets: Array<{ id: PlanTier; dailyAmount: number; recommended: boolean }> = [
    { id: "light", dailyAmount: 180, recommended: false },
    { id: "balanced", dailyAmount: 260, recommended: true },
    { id: "fast", dailyAmount: 450, recommended: false },
  ];

  return presets.map((preset) => {
    const incomePct = Math.round((preset.dailyAmount / safeIncome) * 100);
    const daysNeeded =
      remaining === 0 ? 0 : Math.ceil(remaining / preset.dailyAmount);

    return {
      id: preset.id,
      dailyAmount: preset.dailyAmount,
      incomePct,
      remainingToFund: remaining,
      daysNeeded,
      finishesBeforeDue: daysNeeded <= safeDaysLeft,
      recommended: preset.recommended,
    };
  });
}
