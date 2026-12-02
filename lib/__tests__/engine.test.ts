import { describe, expect, it } from "vitest";
import { calculatePawnCosts, calculatePointsDiscount } from "../cost";
import { buildIponPlans, calculateFundingProgress } from "../plan";
import { evaluateDebtTrapRisk } from "../risk";
import { PAWN_CONFIG } from "../pawnConfig";

describe("PAWN_CONFIG grounding metadata", () => {
  it("attaches source and lastVerified 2026-11-30 to every constant", () => {
    for (const entry of Object.values(PAWN_CONFIG)) {
      expect(entry.source).toBeTruthy();
      expect(entry.lastVerified).toBe("2026-11-30");
    }
  });
});

describe("lib/cost.ts — Marites demo math", () => {
  it("computes exact Marites redemption, last day, and renewal trap figures", () => {
    const result = calculatePawnCosts({
      principal: 5000,
      monthlyRate: 0.04,
      renewals: 2,
      daysLeft: 18,
      points24k: 420,
      applyPointsDiscount: true,
    });

    expect(result.pointsDiscount).toBe(42);
    expect(result.redeemToday).toBe(5368);
    expect(result.redeemLastDay).toBe(5568);
    expect(result.renewToday).toBe(1115);
    expect(result.paidSoFarOnRenewals).toBe(2230);
    expect(result.renewalTrapSteps.map((s) => s.cumulativeFees)).toEqual([
      1115, 2230, 3345,
    ]);
    expect(result.disclaimer).toBe(
      "Estimate only — pawn ticket ang opisyal na basehan."
    );
  });

  it("caps BSP service charge at ₱5 even for large principals", () => {
    const result = calculatePawnCosts({
      principal: 25000,
      renewals: 0,
      daysLeft: 20,
      points24k: 0,
    });
    expect(result.serviceCharge).toBe(5);
  });

  it("converts 24K Good-Payer points at 10 pts = ₱1", () => {
    expect(calculatePointsDiscount(420)).toBe(42);
    expect(calculatePointsDiscount(470)).toBe(47);
  });
});

describe("lib/plan.ts — Income-based ipon plans & progress", () => {
  it("calculates Marites funding progress (₱1,500 / ₱5,368 = 28%)", () => {
    const progress = calculateFundingProgress(1500, 5368);
    expect(progress.fundedPct).toBe(28);
    expect(progress.remainingAmount).toBe(3868);
  });

  it("builds Light, Balanced (recommended), and Fast plans with accurate income %", () => {
    const plans = buildIponPlans({
      targetRedeemAmount: 5368,
      savedAmount: 1500,
      dailyIncome: 800,
      daysLeft: 18,
    });

    expect(plans.map((p) => p.dailyAmount)).toEqual([180, 260, 450]);
    expect(plans[1].recommended).toBe(true);
    expect(plans[2].incomePct).toBe(56); // 450 / 800 = 56.25% -> 56%
  });
});

describe("lib/risk.ts — Explainable Debt-Trap Guard", () => {
  it("triggers Red income alert requiring ack for Fast plan (>50% income)", () => {
    const evalFast = evaluateDebtTrapRisk({
      renewals: 2,
      planDailyAmount: 450,
      dailyIncome: 800,
      daysLeft: 18,
      fundedPct: 28,
      redeemCost: 5368,
      aiValueHigh: 8500,
      workCritical: true,
    });

    expect(evalFast.overallLevel).toBe("red");
    expect(evalFast.requiresIncomeAck).toBe(true);
    expect(evalFast.alerts.some((a) => a.id === "income_danger")).toBe(true);
    expect(evalFast.alerts.some((a) => a.id === "renewals_caution")).toBe(true);
  });

  it("triggers PD 114 advisory when redeemCost > aiValueHigh and not workCritical", () => {
    const evalPd = evaluateDebtTrapRisk({
      renewals: 3,
      planDailyAmount: 180,
      dailyIncome: 800,
      daysLeft: 10,
      fundedPct: 20,
      redeemCost: 6000,
      aiValueHigh: 4500,
      workCritical: false,
    });

    expect(evalPd.showPd114Advisory).toBe(true);
    expect(evalPd.alerts.some((a) => a.id === "timeline_danger")).toBe(true);
    expect(evalPd.alerts.some((a) => a.id === "renewals_danger")).toBe(true);
  });
});
