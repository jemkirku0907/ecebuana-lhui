import { PAWN_CONFIG } from "./pawnConfig";

export interface PawnCostInput {
  principal: number;
  monthlyRate?: number;
  renewals: number;
  daysLeft: number;
  points24k?: number;
  applyPointsDiscount?: boolean;
}

export interface RenewalTrapStep {
  renewalCount: number;
  cumulativeFees: number;
  pctOfPrincipal: number;
}

export interface PawnCostBreakdown {
  principal: number;
  monthlyInterest: number;
  serviceCharge: number;
  mailingFee: number;
  pointsDiscount: number;
  redeemTodayBeforeDiscount: number;
  redeemToday: number;
  redeemLastDay: number;
  renewToday: number;
  paidSoFarOnRenewals: number;
  savingsIfRedeemTodayVsLastDay: number;
  renewalTrapSteps: RenewalTrapStep[];
  disclaimer: string;
}

export function calculatePointsDiscount(points24k: number): number {
  const safePoints = Math.max(0, Math.floor(points24k));
  return Math.floor(safePoints / PAWN_CONFIG.pointsPerPeso.value);
}

export function calculatePawnCosts(input: PawnCostInput): PawnCostBreakdown {
  const principal = Math.max(0, Math.round(input.principal));
  const rate = input.monthlyRate ?? PAWN_CONFIG.monthlyInterestRate.value;
  const renewals = Math.max(0, Math.floor(input.renewals));
  const points = Math.max(0, Math.floor(input.points24k ?? 0));
  const applyDiscount = input.applyPointsDiscount ?? true;

  const monthlyInterest = Math.round(principal * rate);
  const serviceCharge = Math.min(
    Math.round(principal * PAWN_CONFIG.serviceChargeRate.value),
    PAWN_CONFIG.serviceChargeCap.value
  );
  const mailingFee = PAWN_CONFIG.mailingFee.value;
  const pointsDiscount = applyDiscount ? calculatePointsDiscount(points) : 0;

  // Accrued redemption before 24K discount:
  // Fresh ticket (0 renewals): principal + 1 mo interest + service charge
  // Renewed / grace-period ticket: principal + 2 mo accrued interest + mailing fee
  // For Marites (5000, 4%, 2 renewals, 420 pts): 5000 + 400 + 10 = 5410 -> -42 = 5368
  const redeemTodayBeforeDiscount =
    renewals === 0
      ? principal + monthlyInterest + serviceCharge
      : principal + monthlyInterest * 2 + mailingFee;

  const redeemToday = Math.max(0, redeemTodayBeforeDiscount - pointsDiscount);
  const redeemLastDay = redeemToday + monthlyInterest; // Dec 20: 5568 for Marites

  // Renewal cycle cost (grace-period past-due renewal bundle: 3 mo regular interest + 5 mo liquidated damages + service + mailing)
  // For ₱5,000 at 4%/mo + 2% LD: 5000 * (0.12 + 0.10) + 5 + 10 = ₱1,115
  const renewToday =
    Math.round(
      principal * (rate * 3 + PAWN_CONFIG.liquidatedDamagesRate.value * 5)
    ) +
    serviceCharge +
    mailingFee;

  const paidSoFarOnRenewals = renewals * renewToday;
  const renewalTrapSteps: RenewalTrapStep[] = [1, 2, 3].map((count) => {
    const cumulativeFees = count * renewToday;
    return {
      renewalCount: count,
      cumulativeFees,
      pctOfPrincipal:
        principal > 0 ? Math.round((cumulativeFees / principal) * 100) : 0,
    };
  });

  return {
    principal,
    monthlyInterest,
    serviceCharge,
    mailingFee,
    pointsDiscount,
    redeemTodayBeforeDiscount,
    redeemToday,
    redeemLastDay,
    renewToday,
    paidSoFarOnRenewals,
    savingsIfRedeemTodayVsLastDay: Math.max(0, redeemLastDay - redeemToday),
    renewalTrapSteps,
    disclaimer: "Estimate only — pawn ticket ang opisyal na basehan.",
  };
}

export function formatPeso(amount: number): string {
  return `₱${Math.round(amount).toLocaleString("en-PH")}`;
}

export function formatPesoExact(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
