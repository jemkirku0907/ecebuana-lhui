export interface GroundedConstant<T> {
  value: T;
  label: string;
  source: string;
  lastVerified: "2026-11-30";
}

export const PAWN_CONFIG = {
  monthlyInterestRate: {
    value: 0.04,
    label: "~4% / month (₱4 per ₱100); market range 3%–5%",
    source: "Cebuana Pawning FAQ",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  monthlyInterestRange: {
    value: { min: 0.03, max: 0.05 },
    label: "Market range 3%–5% per month",
    source: "Cebuana Pawning FAQ",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<{ min: number; max: number }>,

  serviceChargeRate: {
    value: 0.01,
    label: "1% of principal, capped at max ₱5",
    source: "BSP Regulation",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  serviceChargeCap: {
    value: 5,
    label: "Max ₱5 service charge",
    source: "BSP Regulation",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  liquidatedDamagesRate: {
    value: 0.02,
    label: "2% liquidated damages on past-due renewals",
    source: "Cebuana Sample Ticket",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  mailingFee: {
    value: 10,
    label: "₱10 mailing / notice fee",
    source: "Cebuana Sample Ticket",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  maturityDays: {
    value: 30,
    label: "30-day initial maturity period",
    source: "PD 114 / BSP",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  gracePeriodDays: {
    value: 90,
    label: "90-day legal grace period (~4 months total before mandatory public auction)",
    source: "PD 114 / BSP",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  noDeficiencyLiability: {
    value: true,
    label: "If unredeemed and auctioned, debt is extinguished (no further claim against borrower)",
    source: "PD 114",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<boolean>,

  authorizedRepresentativeDocs: {
    value: [
      "Signed back of official pawn ticket",
      "Owner Valid Government ID (photocopy/original)",
      "Representative Valid Government ID",
    ],
    label: "Allowed with signed back of pawn ticket + Owner Valid ID + Representative Valid ID",
    source: "Cebuana Policy",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<string[]>,

  microSavingsMinDeposit: {
    value: 50,
    label: "₱50 minimum opening deposit, 1 valid ID, zero maintaining balance",
    source: "Cebuana Bank / #LahatKasama",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,

  pointsPerPeso: {
    value: 10,
    label: "10 Good-Payer 24K points = ₱1.00 off pawn interest/fees (Demo)",
    source: "eCebuana 24K Demo Program",
    lastVerified: "2026-11-30",
  } satisfies GroundedConstant<number>,
} as const;
