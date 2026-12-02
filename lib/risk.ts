export type RiskLevel = "green" | "yellow" | "red";

export interface RiskAlert {
  id:
    | "renewals_caution"
    | "renewals_danger"
    | "income_caution"
    | "income_danger"
    | "timeline_danger"
    | "pd114_advisory";
  level: RiskLevel;
  requiresAck?: boolean;
  code: string;
}

export interface RiskInput {
  renewals: number;
  planDailyAmount: number;
  dailyIncome: number;
  daysLeft: number;
  fundedPct: number;
  redeemCost: number;
  aiValueHigh: number;
  workCritical: boolean;
}

export interface RiskEvaluation {
  overallLevel: RiskLevel;
  alerts: RiskAlert[];
  requiresIncomeAck: boolean;
  showPd114Advisory: boolean;
  planIncomePct: number;
}

export function evaluateDebtTrapRisk(input: RiskInput): RiskEvaluation {
  const alerts: RiskAlert[] = [];
  const safeIncome = Math.max(1, input.dailyIncome);
  const planIncomeRatio = input.planDailyAmount / safeIncome;
  const planIncomePct = Math.round(planIncomeRatio * 100);

  // Rule 1: renewals >= 2 -> Yellow; >= 3 -> Red
  if (input.renewals >= 3) {
    alerts.push({
      id: "renewals_danger",
      level: "red",
      code: "RENEWAL_TRAP_HIGH",
    });
  } else if (input.renewals >= 2) {
    alerts.push({
      id: "renewals_caution",
      level: "yellow",
      code: "RENEWAL_TRAP_CAUTION",
    });
  }

  // Rule 2: planPayment > 30% of income -> Yellow; > 50% -> Red (requires "Naiintindihan ko" tap)
  let requiresIncomeAck = false;
  if (planIncomeRatio > 0.5) {
    requiresIncomeAck = true;
    alerts.push({
      id: "income_danger",
      level: "red",
      requiresAck: true,
      code: "INCOME_STRAIN_HIGH",
    });
  } else if (planIncomeRatio > 0.3) {
    alerts.push({
      id: "income_caution",
      level: "yellow",
      code: "INCOME_STRAIN_CAUTION",
    });
  }

  // Rule 3: daysLeft < 14 && fundedPct < 50% -> Red
  if (input.daysLeft < 14 && input.fundedPct < 50) {
    alerts.push({
      id: "timeline_danger",
      level: "red",
      code: "DEADLINE_PRESSURE",
    });
  }

  // Rule 4: redeemCost > aiValueHigh && !workCritical -> "Hindi na Sulit Tubusin" Advisory (PD 114)
  const showPd114Advisory =
    input.redeemCost > input.aiValueHigh && !input.workCritical;
  if (showPd114Advisory) {
    alerts.push({
      id: "pd114_advisory",
      level: "yellow",
      code: "PD114_NO_DEFICIENCY",
    });
  }

  const overallLevel: RiskLevel = alerts.some((a) => a.level === "red")
    ? "red"
    : alerts.some((a) => a.level === "yellow")
      ? "yellow"
      : "green";

  return {
    overallLevel,
    alerts,
    requiresIncomeAck,
    showPd114Advisory,
    planIncomePct,
  };
}
