import type { PlanTier } from "./plan";

export type SupportedLocale = "tl" | "ceb" | "en";

export interface CardActivityItem {
  id: string;
  title: string;
  date: string;
  pointsDelta: number;
  type: "earn" | "redeem" | "queue";
}

export interface CardState {
  cardId: string;
  holderName: string;
  maskedNumber: string;
  points: number;
  queueNumber: string;
  branchName: string;
  slotTime: string;
  estimatedWaitMins: number;
  queueStatus: "waiting" | "serving";
  counterLabel?: string;
  lastSyncedAt: string;
  recentActivity: CardActivityItem[];
}

export interface PawnTicketDemo {
  passCode: string;
  cardId: string;
  customerName: string;
  itemName: string;
  itemCategory: string;
  principal: number;
  monthlyRate: number;
  renewals: number;
  daysLeft: number;
  dueDateLabel: string;
  workCritical: boolean;
  weeklyIncomeAtRisk: number;
  dailyIncome: number;
  aiValueLow: number;
  aiValueHigh: number;
  aiConfidence: "High" | "Medium";
  savedAmount: number;
  selectedPlan: PlanTier;
  branchName: string;
  slotTime: string;
  queueNumber: string;
  microSavingsEnrolled: boolean;
}

export const DEMO_PIN = "1234";

export const MARITES_TICKET: PawnTicketDemo = {
  passCode: "LHUI-7K4M",
  cardId: "24K-8841",
  customerName: "Marites Santos",
  itemName: "Samsung Galaxy A54",
  itemCategory: "Smartphone (Work Essential)",
  principal: 5000,
  monthlyRate: 0.04,
  renewals: 2,
  daysLeft: 18,
  dueDateLabel: "Dec 20",
  workCritical: true,
  weeklyIncomeAtRisk: 5600,
  dailyIncome: 800,
  aiValueLow: 7200,
  aiValueHigh: 8500,
  aiConfidence: "High",
  savedAmount: 1500,
  selectedPlan: "balanced",
  branchName: "Market! Market! BGC",
  slotTime: "2:30 PM",
  queueNumber: "Q-014",
  microSavingsEnrolled: false,
};

export const DEMO_PASS_DIRECTORY: Record<string, PawnTicketDemo> = {
  "LHUI-7K4M": MARITES_TICKET,
  "LHUI-3P9R": {
    passCode: "LHUI-3P9R",
    cardId: "24K-5520",
    customerName: "Ramon Dela Cruz",
    itemName: "18K Gold Ring (3.2g)",
    itemCategory: "Jewelry",
    principal: 6500,
    monthlyRate: 0.04,
    renewals: 0,
    daysLeft: 22,
    dueDateLabel: "Dec 24",
    workCritical: false,
    weeklyIncomeAtRisk: 0,
    dailyIncome: 950,
    aiValueLow: 9200,
    aiValueHigh: 10800,
    aiConfidence: "High",
    savedAmount: 3200,
    selectedPlan: "balanced",
    branchName: "Market! Market! BGC",
    slotTime: "2:45 PM",
    queueNumber: "Q-015",
    microSavingsEnrolled: false,
  },
  "LHUI-9M2X": {
    passCode: "LHUI-9M2X",
    cardId: "24K-1093",
    customerName: "Jonalyn Reyes",
    itemName: "Brother Sewing Machine",
    itemCategory: "Work Equipment",
    principal: 4200,
    monthlyRate: 0.04,
    renewals: 3,
    daysLeft: 9,
    dueDateLabel: "Dec 11",
    workCritical: true,
    weeklyIncomeAtRisk: 4200,
    dailyIncome: 650,
    aiValueLow: 5800,
    aiValueHigh: 7100,
    aiConfidence: "High",
    savedAmount: 900,
    selectedPlan: "light",
    branchName: "Market! Market! BGC",
    slotTime: "3:00 PM",
    queueNumber: "Q-016",
    microSavingsEnrolled: false,
  },
};

export const INITIAL_CARD_STATE: CardState = {
  cardId: "24K-8841",
  holderName: "Marites Santos",
  maskedNumber: "•••• •••• 8841",
  points: 420,
  queueNumber: "Q-014",
  branchName: "Market! Market! BGC",
  slotTime: "2:30 PM",
  estimatedWaitMins: 3,
  queueStatus: "waiting",
  lastSyncedAt: "2026-12-02T09:45:00+08:00",
  recentActivity: [
    {
      id: "act-1",
      title: "On-time Partial Ipon Bonus (Demo)",
      date: "Nov 28",
      pointsDelta: 120,
      type: "earn",
    },
    {
      id: "act-2",
      title: "24K Good-Payer Check-In (Demo)",
      date: "Nov 14",
      pointsDelta: 150,
      type: "earn",
    },
    {
      id: "act-3",
      title: "eCebuana Welcome Credit (Demo)",
      date: "Oct 30",
      pointsDelta: 150,
      type: "earn",
    },
  ],
};

export interface IncomingHandoffRow {
  passCode: string;
  queueNumber: string;
  customerName: string;
  itemName: string;
  intent: "Redeem" | "Partial Ipon" | "Renew Check";
  slotTime: string;
  riskLevel: "green" | "yellow" | "red";
  cardId: string;
}

export const BRANCH_INCOMING_QUEUE: IncomingHandoffRow[] = [
  {
    passCode: "LHUI-7K4M",
    queueNumber: "Q-014",
    customerName: "Marites Santos",
    itemName: "Samsung Galaxy A54",
    intent: "Redeem",
    slotTime: "2:30 PM",
    riskLevel: "yellow",
    cardId: "24K-8841",
  },
  {
    passCode: "LHUI-3P9R",
    queueNumber: "Q-015",
    customerName: "Ramon Dela Cruz",
    itemName: "18K Gold Ring (3.2g)",
    intent: "Partial Ipon",
    slotTime: "2:45 PM",
    riskLevel: "green",
    cardId: "24K-5520",
  },
  {
    passCode: "LHUI-9M2X",
    queueNumber: "Q-016",
    customerName: "Jonalyn Reyes",
    itemName: "Brother Sewing Machine",
    intent: "Renew Check",
    slotTime: "3:00 PM",
    riskLevel: "red",
    cardId: "24K-1093",
  },
];

export const BRANCH_INVENTORY_TREND_MOCK = [
  { month: "Jul", unredeemedPct: 34 },
  { month: "Aug", unredeemedPct: 31 },
  { month: "Sep", unredeemedPct: 29 },
  { month: "Oct", unredeemedPct: 24 },
  { month: "Nov", unredeemedPct: 19 },
  { month: "Dec", unredeemedPct: 14 },
];
