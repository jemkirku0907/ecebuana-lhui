import { MARITES_TICKET, type PawnTicketDemo } from "./demoData";
import { calculatePawnCosts } from "./cost";
import type { PlanTier } from "./plan";

export interface PawnItemRecord extends PawnTicketDemo {
  id: string;
  pawnDate: string;
  graceEndLabel: string;
  status: "active" | "redeemed";
  verifiedTicket: boolean;
  skippedDays: number;
  customContribution?: number;
  contributionCadence?: "daily" | "weekly";
}

export interface TransactionRecord {
  id: string;
  date: string;
  title: string;
  amount: number;
  kind: "ipon" | "renewal" | "redemption" | "points";
  verification: "verified" | "simulated" | "manual";
  itemName: string;
}

export interface SavingsGoalRecord {
  id: string;
  name: string;
  target: number;
  saved: number;
  category: "emergency" | "personal";
}

export const INITIAL_PAWN_ITEMS: PawnItemRecord[] = [
  {
    ...MARITES_TICKET,
    id: "item-galaxy-a54",
    pawnDate: "Sep 20, 2026",
    graceEndLabel: "Mar 20, 2027",
    status: "active",
    verifiedTicket: true,
    skippedDays: 0,
    contributionCadence: "daily",
  },
  {
    id: "item-gold-necklace",
    passCode: "LHUI-4N8P",
    cardId: "24K-8841",
    customerName: "Marites Santos",
    itemName: "18K Gold Necklace (4.5g)",
    itemCategory: "Jewelry",
    principal: 8000,
    monthlyRate: 0.04,
    renewals: 1,
    daysLeft: 9,
    dueDateLabel: "Dec 11",
    pawnDate: "Oct 11, 2026",
    graceEndLabel: "Mar 11, 2027",
    workCritical: false,
    weeklyIncomeAtRisk: 0,
    dailyIncome: 800,
    aiValueLow: 11500,
    aiValueHigh: 13200,
    aiConfidence: "High",
    savedAmount: 2000,
    selectedPlan: "balanced",
    branchName: "Market! Market! BGC Branch",
    slotTime: "2:30 PM",
    queueNumber: "Q-014",
    microSavingsEnrolled: false,
    status: "active",
    verifiedTicket: false,
    skippedDays: 0,
    contributionCadence: "weekly",
    customContribution: 1500,
  },
];

export const INITIAL_TRANSACTIONS: TransactionRecord[] = [
  {
    id: "tx-1",
    date: "Dec 01, 2026 01:15 PM",
    title: "Partial Ipon Deposit (eCebuana)",
    amount: 260,
    kind: "ipon",
    verification: "simulated",
    itemName: "Samsung Galaxy A54",
  },
  {
    id: "tx-2",
    date: "Nov 28, 2026 04:10 PM",
    title: "Good-Payer Bonus (+50 pts)",
    amount: 50,
    kind: "points",
    verification: "simulated",
    itemName: "24K Card",
  },
  {
    id: "tx-3",
    date: "Nov 20, 2026 10:42 AM",
    title: "2nd Pawn Ticket Renewal",
    amount: 1115,
    kind: "renewal",
    verification: "verified",
    itemName: "Samsung Galaxy A54",
  },
  {
    id: "tx-4",
    date: "Oct 20, 2026 11:05 AM",
    title: "1st Pawn Ticket Renewal",
    amount: 1115,
    kind: "renewal",
    verification: "verified",
    itemName: "Samsung Galaxy A54",
  },
];

export const INITIAL_SAVINGS_GOALS: SavingsGoalRecord[] = [
  {
    id: "goal-emergency",
    name: "Sari-Sari Emergency Fund",
    target: 5000,
    saved: 3048,
    category: "emergency",
  },
  {
    id: "goal-school",
    name: "School Supplies Reserve",
    target: 2500,
    saved: 650,
    category: "personal",
  },
];

export const PORTFOLIO_STORAGE_KEY = "lhui.portfolio.v1";
export const TX_STORAGE_KEY = "lhui.transactions.v1";
export const GOALS_STORAGE_KEY = "lhui.goals.v1";

export function loadPortfolio(): PawnItemRecord[] {
  if (typeof window === "undefined") return INITIAL_PAWN_ITEMS;
  try {
    const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) return INITIAL_PAWN_ITEMS;
    const parsed = JSON.parse(raw) as PawnItemRecord[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : INITIAL_PAWN_ITEMS;
  } catch {
    return INITIAL_PAWN_ITEMS;
  }
}

export function savePortfolio(items: PawnItemRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function loadTransactions(): TransactionRecord[] {
  if (typeof window === "undefined") return INITIAL_TRANSACTIONS;
  try {
    const raw = localStorage.getItem(TX_STORAGE_KEY);
    if (!raw) return INITIAL_TRANSACTIONS;
    const parsed = JSON.parse(raw) as TransactionRecord[];
    return Array.isArray(parsed) ? parsed : INITIAL_TRANSACTIONS;
  } catch {
    return INITIAL_TRANSACTIONS;
  }
}

export function appendTransaction(tx: TransactionRecord): TransactionRecord[] {
  const next = [tx, ...loadTransactions()].slice(0, 50);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function loadGoals(): SavingsGoalRecord[] {
  if (typeof window === "undefined") return INITIAL_SAVINGS_GOALS;
  try {
    const raw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) return INITIAL_SAVINGS_GOALS;
    const parsed = JSON.parse(raw) as SavingsGoalRecord[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : INITIAL_SAVINGS_GOALS;
  } catch {
    return INITIAL_SAVINGS_GOALS;
  }
}

export function saveGoals(goals: SavingsGoalRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
  } catch {
    // Ignore
  }
}

export function computePortfolioTotals(
  items: PawnItemRecord[],
  points24k: number
) {
  let totalOutstanding = 0;
  let totalSaved = 0;
  let urgentCount = 0;

  for (const item of items) {
    if (item.status !== "active") continue;
    const costs = calculatePawnCosts({
      principal: item.principal,
      monthlyRate: item.monthlyRate,
      renewals: item.renewals,
      daysLeft: item.daysLeft,
      points24k: item.id === "item-galaxy-a54" ? points24k : 0,
      applyPointsDiscount: item.id === "item-galaxy-a54",
    });
    const remaining = Math.max(0, costs.redeemToday - item.savedAmount);
    totalOutstanding += remaining;
    totalSaved += item.savedAmount;
    if (item.daysLeft <= 14) urgentCount += 1;
  }

  return { totalOutstanding, totalSaved, urgentCount };
}

export function calculateFlexibleTargetDate(params: {
  remainingAmount: number;
  contributionAmount: number;
  cadence: "daily" | "weekly";
  skippedDays: number;
  baseDate?: Date;
}): { periodsNeeded: number; daysNeeded: number; targetDateLabel: string } {
  const safeContrib = Math.max(10, Math.round(params.contributionAmount));
  const periodsNeeded =
    params.remainingAmount <= 0
      ? 0
      : Math.ceil(params.remainingAmount / safeContrib);
  const baseDays =
    params.cadence === "weekly" ? periodsNeeded * 7 : periodsNeeded;
  const daysNeeded = baseDays + Math.max(0, params.skippedDays);
  const base = params.baseDate ?? new Date("2026-12-02T00:00:00+08:00");
  const target = new Date(base.getTime() + daysNeeded * 86_400_000);
  const targetDateLabel = target.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
  return { periodsNeeded, daysNeeded, targetDateLabel };
}

export function recommendDailySavings(params: {
  dailyIncome: number;
  dailyEssentialExpenses: number;
}): {
  disposable: number;
  recommendedDaily: number;
  recommendedTier: PlanTier;
} {
  const disposable = Math.max(
    0,
    Math.round(params.dailyIncome - params.dailyEssentialExpenses)
  );
  // Safe cap: at most 65% of disposable income and <= 35% of gross daily income
  const safeCap = Math.min(
    Math.round(disposable * 0.65),
    Math.round(params.dailyIncome * 0.35)
  );
  const recommendedDaily = Math.max(50, safeCap);
  const recommendedTier: PlanTier =
    recommendedDaily < 210
      ? "light"
      : recommendedDaily <= 350
        ? "balanced"
        : "fast";

  return { disposable, recommendedDaily, recommendedTier };
}
