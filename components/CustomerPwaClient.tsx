"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Gem,
  HelpCircle,
  History,
  Home,
  Landmark,
  MapPin,
  MessageSquare,
  PiggyBank,
  Plus,
  PlusCircle,
  QrCode,
  Receipt,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Volume2,
  Wallet,
} from "lucide-react";
import {
  INITIAL_CARD_STATE,
  MARITES_TICKET,
  type CardState,
  type PawnTicketDemo,
} from "@/lib/demoData";
import {
  INITIAL_PAWN_ITEMS,
  appendTransaction,
  calculateFlexibleTargetDate,
  computePortfolioTotals,
  loadPortfolio,
  recommendDailySavings,
  savePortfolio,
  type PawnItemRecord,
} from "@/lib/portfolio";
import { calculatePawnCosts, formatPeso, formatPesoExact } from "@/lib/cost";
import {
  buildIponPlans,
  calculateFundingProgress,
  type PlanTier,
} from "@/lib/plan";
import { evaluateDebtTrapRisk } from "@/lib/risk";
import { getDictionary, interpolate } from "@/lib/i18n";
import { apiUrl } from "@/lib/basePath";
import { speakWithElevenLabsOrFallback } from "@/lib/tts";
import { usePreferences } from "@/lib/preferences";
import { getBranchById } from "@/lib/branches";
import {
  DEFAULT_ACCOUNT_PROFILE,
  extractCardRouteId,
  readAccountProfile,
  type AccountProfile,
} from "@/lib/auth";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { TurnstileGate } from "@/components/TurnstileGate";
import { triggerDemoQueueAlert } from "@/components/QueueCallNotifier";

type ScreenView = "home" | "pawn" | "send" | "truecost" | "plan" | "pass";
type AccountTab = "wallet" | "savings";
type WalletActionMode =
  | null
  | "cashin"
  | "load"
  | "bills"
  | "send_wallet"
  | "send_savings"
  | "send_pickup"
  | "send_instapay";

export function CustomerPwaClient() {
  const searchParams = useSearchParams();
  const initialViewParam = searchParams.get("view") as ScreenView | null;
  const urlPts = Number(searchParams.get("pts") ?? "");
  const urlApply24k = searchParams.get("apply24k") === "1";

  const [view, setView] = useState<ScreenView>(() => {
    if (
      initialViewParam === "home" ||
      initialViewParam === "pawn" ||
      initialViewParam === "send" ||
      initialViewParam === "truecost" ||
      initialViewParam === "plan" ||
      initialViewParam === "pass"
    ) {
      return initialViewParam;
    }
    return urlApply24k ? "truecost" : "home";
  });
  // Follow in-app navigation to /app?view=... (e.g. Lhui chat action links)
  // while this screen is already mounted; useState above only reads it once.
  useEffect(() => {
    if (
      initialViewParam === "home" ||
      initialViewParam === "pawn" ||
      initialViewParam === "send" ||
      initialViewParam === "truecost" ||
      initialViewParam === "plan" ||
      initialViewParam === "pass"
    ) {
      setView(initialViewParam);
      window.scrollTo({ top: 0 });
    }
  }, [initialViewParam, searchParams]);
  useEffect(() => {
    const onOpenView = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      if (
        next === "home" ||
        next === "pawn" ||
        next === "send" ||
        next === "truecost" ||
        next === "plan" ||
        next === "pass"
      ) {
        setView(next);
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("lhui:open-view", onOpenView);
    return () => window.removeEventListener("lhui:open-view", onOpenView);
  }, []);

  const [accountProfile, setAccountProfile] = useState<AccountProfile>(
    DEFAULT_ACCOUNT_PROFILE
  );

  useEffect(() => {
    const syncProfile = () => setAccountProfile(readAccountProfile());
    syncProfile();
    window.addEventListener("lhui:account-updated", syncProfile);
    window.addEventListener("lhui:reset", syncProfile);
    return () => {
      window.removeEventListener("lhui:account-updated", syncProfile);
      window.removeEventListener("lhui:reset", syncProfile);
    };
  }, []);

  const {
    lang: locale,
    voiceEnabled,
    speechSupported,
    selectedBranchId,
    markHasSavedData,
    resetAllLocalDemoData,
  } = usePreferences();

  const selectedBranch = useMemo(
    () => getBranchById(selectedBranchId),
    [selectedBranchId]
  );

  const [accountTab, setAccountTab] = useState<AccountTab>("wallet");
  const [hideBalance, setHideBalance] = useState<boolean>(false);
  const [turnstileReady, setTurnstileReady] = useState<boolean>(false);
  const [portfolio, setPortfolio] = useState<PawnItemRecord[]>(INITIAL_PAWN_ITEMS);
  const [activeItemId, setActiveItemId] = useState<string>(INITIAL_PAWN_ITEMS[0].id);
  const [ticket, setTicket] = useState<PawnTicketDemo>(MARITES_TICKET);
  const [dailyExpenses, setDailyExpenses] = useState<number>(400);
  const [cadence, setCadence] = useState<"daily" | "weekly">("daily");
  const [skippedDays, setSkippedDays] = useState<number>(0);
  const [showGlossary, setShowGlossary] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [addMode, setAddMode] = useState<"scan" | "manual">("scan");
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [draftName, setDraftName] = useState<string>("");
  const [draftPrincipal, setDraftPrincipal] = useState<string>("3500");
  const [draftRate, setDraftRate] = useState<string>("4");
  const [draftDue, setDraftDue] = useState<string>("Dec 28");
  const [draftDaysLeft, setDraftDaysLeft] = useState<string>("26");
  const [walletBalance, setWalletBalance] = useState<number>(1000);
  const [savingsBalance, setSavingsBalance] = useState<number>(3047.78);
  const [walletAction, setWalletAction] = useState<WalletActionMode>(null);
  const [walletActionRecipient, setWalletActionRecipient] =
    useState<string>("0917 555 0142");
  const [walletActionProvider, setWalletActionProvider] =
    useState<string>("Globe");
  const [walletActionAmount, setWalletActionAmount] = useState<number>(500);
  const [walletToast, setWalletToast] = useState<string | null>(null);
  const [walletActionStep, setWalletActionStep] = useState<
    "form" | "review" | "done"
  >("form");
  const [walletActionError, setWalletActionError] = useState<string | null>(
    null
  );
  const [walletReceipt, setWalletReceipt] = useState<{
    refNo: string;
    date: string;
    message: string;
    amount: number;
    newBalance: number;
  } | null>(null);
  const [points24k, setPoints24k] = useState<number>(
    Number.isFinite(urlPts) && urlPts > 0 ? urlPts : INITIAL_CARD_STATE.points
  );
  const [apply24kDiscount, setApply24kDiscount] = useState<boolean>(true);
  const [incomeAck, setIncomeAck] = useState<boolean>(false);
  const [autoRollMicro, setAutoRollMicro] = useState<boolean>(true);
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [depositToast, setDepositToast] = useState<string | null>(null);
  const [showPointsSheet, setShowPointsSheet] = useState<boolean>(false);
  const [pendingDepositChannel, setPendingDepositChannel] = useState<
    "eCebuana Wallet" | "GCash" | "Maya" | null
  >(null);
  const [showRepChecklist, setShowRepChecklist] = useState<boolean>(false);
  const [repChecked, setRepChecked] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);

  const t = useMemo(() => getDictionary(locale), [locale]);

  const syncCardPoints = useCallback(async () => {
    try {
      const res = await fetch(
        apiUrl(`/api/card/${encodeURIComponent(ticket.cardId)}`),
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = (await res.json()) as { card?: CardState };
      if (json.card && typeof json.card.points === "number") {
        setPoints24k(json.card.points);
      }
    } catch {
      // Offline-safe
    }
  }, [ticket.cardId]);

  useEffect(() => {
    const loaded = loadPortfolio();
    setPortfolio(loaded);
  }, []);

  useEffect(() => {
    if (!Number.isFinite(urlPts) || urlPts <= 0) {
      syncCardPoints();
    }
  }, [syncCardPoints, urlPts]);

  const portfolioTotals = useMemo(
    () => computePortfolioTotals(portfolio, points24k),
    [portfolio, points24k]
  );

  const incomeRec = useMemo(
    () =>
      recommendDailySavings({
        dailyIncome: ticket.dailyIncome,
        dailyEssentialExpenses: dailyExpenses,
      }),
    [ticket.dailyIncome, dailyExpenses]
  );

  // Pure TypeScript calculations (ZERO inline math)
  const costs = useMemo(
    () =>
      calculatePawnCosts({
        principal: ticket.principal,
        monthlyRate: ticket.monthlyRate,
        renewals: ticket.renewals,
        daysLeft: ticket.daysLeft,
        points24k,
        applyPointsDiscount: apply24kDiscount,
      }),
    [
      ticket.principal,
      ticket.monthlyRate,
      ticket.renewals,
      ticket.daysLeft,
      points24k,
      apply24kDiscount,
    ]
  );

  const progress = useMemo(
    () => calculateFundingProgress(ticket.savedAmount, costs.redeemToday),
    [ticket.savedAmount, costs.redeemToday]
  );

  const plans = useMemo(
    () =>
      buildIponPlans({
        targetRedeemAmount: costs.redeemToday,
        savedAmount: ticket.savedAmount,
        dailyIncome: ticket.dailyIncome,
        daysLeft: ticket.daysLeft,
      }),
    [costs.redeemToday, ticket.savedAmount, ticket.dailyIncome, ticket.daysLeft]
  );

  const activePlan = useMemo(
    () => plans.find((p) => p.id === ticket.selectedPlan) ?? plans[1],
    [plans, ticket.selectedPlan]
  );

  const risk = useMemo(
    () =>
      evaluateDebtTrapRisk({
        renewals: ticket.renewals,
        planDailyAmount: activePlan.dailyAmount,
        dailyIncome: ticket.dailyIncome,
        daysLeft: ticket.daysLeft,
        fundedPct: progress.fundedPct,
        redeemCost: costs.redeemToday,
        aiValueHigh: ticket.aiValueHigh,
        workCritical: ticket.workCritical,
      }),
    [
      ticket.renewals,
      activePlan.dailyAmount,
      ticket.dailyIncome,
      ticket.daysLeft,
      progress.fundedPct,
      costs.redeemToday,
      ticket.aiValueHigh,
      ticket.workCritical,
    ]
  );

  const syncPassToServer = useCallback(async (updated: PawnTicketDemo) => {
    try {
      await fetch(apiUrl(`/api/pass/${encodeURIComponent(updated.passCode)}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
    } catch {
      // Non-fatal in offline mode
    }
  }, []);

  useEffect(() => {
    setTicket((prev) =>
      prev.branchName === selectedBranch.name
        ? prev
        : { ...prev, branchName: selectedBranch.name }
    );
  }, [selectedBranch.name]);

  const handleSelectPlan = (tier: PlanTier) => {
    markHasSavedData();
    const next = { ...ticket, selectedPlan: tier };
    setTicket(next);
    if (tier !== "fast") setIncomeAck(false);
    syncPassToServer(next);
  };

  const handlePartialIponDeposit = (
    channel: "eCebuana Wallet" | "GCash" | "Maya"
  ) => {
    markHasSavedData();
    const amount = activePlan.dailyAmount;
    const nextSaved = Math.min(costs.redeemToday, ticket.savedAmount + amount);
    const next = { ...ticket, savedAmount: nextSaved };
    setTicket(next);
    setPortfolio((prev) => {
      const updated = prev.map((it) =>
        it.id === activeItemId ? { ...it, savedAmount: nextSaved } : it
      );
      savePortfolio(updated);
      return updated;
    });
    appendTransaction({
      id: `tx-${Date.now()}`,
      date: new Date().toLocaleString("en-PH", {
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
      title: `Partial Ipon Deposit (${channel})`,
      amount,
      kind: "ipon",
      verification: "simulated",
      itemName: ticket.itemName,
    });
    if (channel === "eCebuana Wallet") {
      setWalletBalance((prev) => Math.max(0, prev - amount));
    }
    setDepositToast(
      `+${formatPeso(amount)} deposited via ${channel} (Demo) • ${formatPeso(
        Math.max(0, costs.redeemToday - nextSaved)
      )} left`
    );
    syncPassToServer(next);
  };

  const handleSelectPortfolioItem = (item: PawnItemRecord) => {
    setActiveItemId(item.id);
    setTicket(item);
    setSkippedDays(item.skippedDays ?? 0);
    setCadence(item.contributionCadence ?? "daily");
    setView("truecost");
  };

  const handleSimulateScan = () => {
    setScanStatus("Na-extract ang detalye mula sa sample pawn ticket (Demo OCR). I-review bago i-save.");
    setDraftName("Makita Cordless Drill");
    setDraftPrincipal("3500");
    setDraftRate("4");
    setDraftDue("Dec 28");
    setDraftDaysLeft("26");
  };

  const handleSaveNewTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draftName.trim();
    const principalVal = Math.max(100, Number(draftPrincipal) || 2000);
    const rateVal = Math.max(1, Math.min(10, Number(draftRate) || 4)) / 100;
    const daysVal = Math.max(1, Number(draftDaysLeft) || 20);
    if (!name) return;

    const newItem: PawnItemRecord = {
      ...MARITES_TICKET,
      id: `item-${Date.now()}`,
      passCode: `LHUI-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      itemName: name,
      itemCategory: "Added Ticket",
      principal: principalVal,
      monthlyRate: rateVal,
      renewals: 0,
      daysLeft: daysVal,
      dueDateLabel: draftDue || "Dec 28",
      pawnDate: "Dec 02, 2026",
      graceEndLabel: "Mar 28, 2027",
      savedAmount: 0,
      aiValueLow: Math.round(principalVal * 1.3),
      aiValueHigh: Math.round(principalVal * 1.6),
      status: "active",
      verifiedTicket: addMode === "scan",
      skippedDays: 0,
      contributionCadence: "daily",
    };

    const updated = [...portfolio, newItem];
    setPortfolio(updated);
    savePortfolio(updated);
    markHasSavedData();
    setShowAddModal(false);
    setDraftName("");
    setScanStatus(null);
  };

  const handleToggleAutoRoll = () => {
    const nextVal = !autoRollMicro;
    setAutoRollMicro(nextVal);
    const next = { ...ticket, microSavingsEnrolled: nextVal };
    setTicket(next);
    syncPassToServer(next);
  };

  const handleResetDemo = async () => {
    resetAllLocalDemoData();
    setTicket(MARITES_TICKET);
    setWalletBalance(1000);
    setSavingsBalance(3047.78);
    setPoints24k(INITIAL_CARD_STATE.points);
    setApply24kDiscount(true);
    setIncomeAck(false);
    setDepositToast(null);
    try {
      await Promise.all([
        fetch(apiUrl(`/api/pass/${encodeURIComponent(MARITES_TICKET.passCode)}`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reset: true }),
        }),
        fetch(apiUrl(`/api/card/${encodeURIComponent(MARITES_TICKET.cardId)}`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset" }),
        }),
      ]);
    } catch {
      // Offline-safe
    }
  };

  const speakSummary = (text: string) => {
    setSpeaking(true);
    void speakWithElevenLabsOrFallback(text, locale, () => setSpeaking(false));
  };

  const handleConfirmPendingDeposit = () => {
    if (!pendingDepositChannel) return;
    handlePartialIponDeposit(pendingDepositChannel);
    setPendingDepositChannel(null);
  };

  const depositConfirmModal = pendingDepositChannel ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm Partial Ipon Deposit"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-[2px] sm:items-center"
    >
      <div className="w-full max-w-[358px] rounded-[24px] bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5ED7]">
            Confirm Deposit (Demo)
          </span>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#003876]">
            {pendingDepositChannel}
          </span>
        </div>

        <h2 className="mt-2 text-lg font-bold text-slate-900 tabular-nums">
          Send {formatPeso(activePlan.dailyAmount)} to Tubos Ipon?
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Please verify before applying funds toward your{" "}
          <span className="font-semibold text-slate-800">{ticket.itemName}</span>{" "}
          redemption balance.
        </p>

        <div className="mt-3.5 space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-xs tabular-nums">
          <div className="flex justify-between text-slate-600">
            <span>Current Tubos Ipon</span>
            <span className="font-semibold text-slate-900">
              {formatPeso(progress.savedAmount)}
            </span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Deposit Amount</span>
            <span className="font-bold">
              +{formatPeso(activePlan.dailyAmount)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-[#003876]">
            <span>New Remaining Balance</span>
            <span>
              {formatPeso(
                Math.max(0, progress.remainingAmount - activePlan.dailyAmount)
              )}
            </span>
          </div>
        </div>

        {!turnstileReady && (
          <div className="mt-3">
            <TurnstileGate
              label="I-verify bago maghulog"
              onVerified={() => setTurnstileReady(true)}
            />
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPendingDepositChannel(null)}
            className="rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!turnstileReady}
            onClick={handleConfirmPendingDeposit}
            className="rounded-xl bg-[#0B5ED7] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#003876] disabled:bg-slate-300 tabular-nums"
          >
            Confirm ({formatPeso(activePlan.dailyAmount)})
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const closeWalletAction = () => {
    setWalletAction(null);
    setWalletActionStep("form");
    setWalletActionError(null);
    setWalletReceipt(null);
  };
  const openWalletAction = (mode: Exclude<WalletActionMode, null>) => {
    setWalletAction(mode);
    setWalletActionStep("form");
    setWalletActionError(null);
    setWalletReceipt(null);
    if (mode === "cashin") {
      setWalletActionProvider("GCash");
      setWalletActionAmount(500);
    } else if (mode === "load") {
      setWalletActionProvider("Globe");
      setWalletActionRecipient("0917 555 0142");
      setWalletActionAmount(100);
    } else if (mode === "bills") {
      setWalletActionProvider("Meralco");
      setWalletActionRecipient("1029-4821-00");
      setWalletActionAmount(500);
    } else if (mode === "send_wallet") {
      setWalletActionProvider("eCebuana Wallet");
      setWalletActionRecipient("0917 882 3410");
      setWalletActionAmount(200);
    } else if (mode === "send_savings") {
      setWalletActionProvider("eCebuana Micro Savings");
      setWalletActionRecipient("My Micro Savings");
      setWalletActionAmount(100);
    } else if (mode === "send_pickup") {
      setWalletActionProvider("Cebuana Cash Pickup");
      setWalletActionRecipient("Juan Dela Cruz");
      setWalletActionAmount(500);
    } else if (mode === "send_instapay") {
      setWalletActionProvider("BDO");
      setWalletActionRecipient("0041-8820-1923");
      setWalletActionAmount(300);
    }
  };

  // Step 1: validate the form, then show the review screen (no money moves yet)
  const handleSubmitWalletAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletAction || !turnstileReady) return;
    const amt = Math.max(50, Math.round(walletActionAmount));
    if (
      walletAction !== "cashin" &&
      walletAction !== "send_savings" &&
      !walletActionRecipient.trim()
    ) {
      setWalletActionError("Please enter the recipient details.");
      return;
    }
    if (walletAction !== "cashin" && amt > walletBalance) {
      setWalletActionError(
        `Insufficient demo wallet balance (${formatPesoExact(walletBalance)}). Try Cash In first.`
      );
      return;
    }
    setWalletActionError(null);
    setWalletActionStep("review");
  };
  // Step 2: user confirmed on the review screen, so apply the transaction
  const handleConfirmWalletAction = () => {
    if (!walletAction || !turnstileReady) return;
    const amt = Math.max(50, Math.round(walletActionAmount));
    let message: string;
    let newBalance: number;
    if (walletAction === "cashin") {
      newBalance = walletBalance + amt;
      message = `Added ${formatPeso(amt)} from ${walletActionProvider} to your eCebuana Wallet (Demo).`;
    } else {
      if (amt > walletBalance) {
        setWalletActionError(
          `Insufficient demo wallet balance (${formatPesoExact(walletBalance)}). Try Cash In first.`
        );
        setWalletActionStep("form");
        return;
      }
      newBalance = walletBalance - amt;
      if (walletAction === "send_savings") {
        setSavingsBalance((prev) => prev + amt);
        message = `Transferred ${formatPeso(amt)} into eCebuana Micro Savings (Demo).`;
      } else if (walletAction === "load") {
        message = `Sent ${formatPeso(amt)} ${walletActionProvider} load to ${walletActionRecipient} (Demo).`;
      } else if (walletAction === "bills") {
        message = `Paid ${formatPeso(amt)} to ${walletActionProvider} (${walletActionRecipient}) (Demo).`;
      } else if (walletAction === "send_pickup") {
        message = `Cash Pickup ready for ${walletActionRecipient} (${formatPeso(amt)} • Control #CL-88421 Demo).`;
      } else {
        message = `Sent ${formatPeso(amt)} via ${walletActionProvider} to ${walletActionRecipient} (Demo).`;
      }
    }
    setWalletBalance(newBalance);
    setWalletToast(message);
    setWalletReceipt({
      refNo: `ECB-${Date.now().toString().slice(-8)}`,
      date: new Date().toLocaleString("en-PH", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      message,
      amount: amt,
      newBalance,
    });
    setWalletActionStep("done");
  };
  const walletActionModal = walletAction ? (() => {
    const config: Record<
      Exclude<WalletActionMode, null>,
      {
        badge: string;
        title: string;
        providers: string[];
        recipientLabel: string;
        presets: number[];
        cta: string;
      }
    > = {
      cashin: {
        badge: "CASH IN (DEMO)",
        title: "Add funds to eCebuana Wallet",
        providers: ["GCash", "Maya", "BDO", "Cebuana Branch"],
        recipientLabel: "Source Reference",
        presets: [500, 1000, 2000],
        cta: "Cash In",
      },
      load: {
        badge: "BUY LOAD (DEMO)",
        title: "Buy Prepaid Mobile Load",
        providers: ["Globe", "Smart", "DITO", "TM"],
        recipientLabel: "Mobile Number",
        presets: [50, 100, 300],
        cta: "Buy Load",
      },
      bills: {
        badge: "PAY BILLS (DEMO)",
        title: "Pay Utility or Gov Bill",
        providers: ["Meralco", "Maynilad", "PLDT", "SSS"],
        recipientLabel: "Account Number",
        presets: [300, 500, 1000],
        cta: "Pay Bill",
      },
      send_wallet: {
        badge: "ECEBUANA TRANSFER (DEMO)",
        title: "Send to Other eCebuana Wallet",
        providers: ["eCebuana Wallet"],
        recipientLabel: "Recipient Mobile Number",
        presets: [100, 200, 500],
        cta: "Send Now",
      },
      send_savings: {
        badge: "MICRO SAVINGS (DEMO)",
        title: "Move to eCebuana Micro Savings",
        providers: ["eCebuana Micro Savings"],
        recipientLabel: "Destination",
        presets: [50, 100, 250],
        cta: "Transfer to Savings",
      },
      send_pickup: {
        badge: "CASH PICKUP (DEMO)",
        title: "Send for Branch Cash Pickup",
        providers: ["Cebuana Cash Pickup"],
        recipientLabel: "Receiver Full Name",
        presets: [200, 500, 1000],
        cta: "Create Pickup Code",
      },
      send_instapay: {
        badge: "INSTAPAY (DEMO)",
        title: "Send to Other Banks / E-Wallets",
        providers: ["BDO", "BPI", "GCash", "Maya"],
        recipientLabel: "Account / Mobile Number",
        presets: [200, 300, 500],
        cta: "Send via InstaPay",
      },
    };
    const cfg = config[walletAction];
    const isCashIn = walletAction === "cashin";
    const reviewAmount = Math.max(50, Math.round(walletActionAmount));
    const reviewRows: Array<[string, string]> = [
      ["Transaction", cfg.title],
      [isCashIn ? "Source" : "Provider", walletActionProvider],
      ...(walletAction !== "cashin" && walletAction !== "send_savings"
        ? ([[cfg.recipientLabel, walletActionRecipient]] as Array<[string, string]>)
        : []),
      ["Amount", formatPesoExact(reviewAmount)],
      ["Service Fee", formatPesoExact(0)],
      ["Current Balance", formatPesoExact(walletBalance)],
    ];
    if (walletActionStep === "review") {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Confirm ${cfg.title}`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <div className="w-full max-w-[366px] rounded-[24px] bg-white p-5 shadow-2xl">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5ED7]">
              Review &amp; Confirm (Demo)
            </span>
            <h2 className="mt-1 text-base font-bold text-slate-900 tabular-nums">
              {isCashIn ? "Cash in" : "Pay"} {formatPesoExact(reviewAmount)}?
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Please check the details. This cannot be undone once confirmed.
            </p>
            <dl className="mt-3.5 space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-xs tabular-nums">
              {reviewRows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="text-right font-semibold text-slate-900 break-all">
                    {value}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-1.5 font-bold text-[#003876]">
                <dt>Balance After</dt>
                <dd>
                  {formatPesoExact(
                    isCashIn
                      ? walletBalance + reviewAmount
                      : walletBalance - reviewAmount
                  )}
                </dd>
              </div>
            </dl>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWalletActionStep("form")}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!turnstileReady}
                onClick={handleConfirmWalletAction}
                className="min-h-[44px] rounded-xl bg-[#0B5ED7] text-xs font-bold text-white hover:bg-[#003876] disabled:bg-slate-300 tabular-nums"
              >
                Confirm {isCashIn ? "Cash In" : "Payment"}
              </button>
            </div>
          </div>
        </div>
      );
    }
    if (walletActionStep === "done" && walletReceipt) {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Transaction Successful"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <div className="w-full max-w-[366px] rounded-[24px] bg-white p-5 text-center shadow-2xl">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
            <h2 className="mt-2 text-base font-bold text-slate-900">
              Transaction Successful
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {walletReceipt.message}
            </p>
            <dl className="mt-3.5 space-y-1.5 rounded-2xl bg-slate-50 p-3.5 text-left text-xs tabular-nums">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Reference No.</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {walletReceipt.refNo}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Date</dt>
                <dd className="font-semibold text-slate-900">
                  {walletReceipt.date}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-semibold text-slate-900">
                  {formatPesoExact(walletReceipt.amount)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-1.5 font-bold text-[#003876]">
                <dt>New Wallet Balance</dt>
                <dd>{formatPesoExact(walletReceipt.newBalance)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[10px] text-slate-400">
              Simulated demo transaction. No real money was moved.
            </p>
            <button
              type="button"
              onClick={closeWalletAction}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0B5ED7] text-xs font-bold text-white hover:bg-[#003876]"
            >
              Done
            </button>
          </div>
        </div>
      );
    }
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={cfg.title}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
      >
        <form
          onSubmit={handleSubmitWalletAction}
          className="w-full max-w-[366px] rounded-[24px] bg-white p-5 shadow-2xl"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5ED7]">
              {cfg.badge}
            </span>
            <button
              type="button"
              onClick={closeWalletAction}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Isara
            </button>
          </div>
          <h2 className="mt-1 text-base font-bold text-slate-900">
            {cfg.title}
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Wallet Balance: {formatPesoExact(walletBalance)} • Simulated demo only
          </p>

          {cfg.providers.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {cfg.providers.map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setWalletActionProvider(prov)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    walletActionProvider === prov
                      ? "bg-[#003876] text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {prov}
                </button>
              ))}
            </div>
          )}

          {walletAction !== "cashin" && walletAction !== "send_savings" && (
            <div className="mt-3">
              <label className="text-[11px] font-semibold text-slate-500">
                {cfg.recipientLabel}
              </label>
              <input
                type="text"
                required
                value={walletActionRecipient}
                onChange={(e) => setWalletActionRecipient(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
              />
            </div>
          )}

          <div className="mt-3">
            <label className="text-[11px] font-semibold text-slate-500">
              Amount (₱)
            </label>
            <div className="mt-1 flex gap-1.5">
              {cfg.presets.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setWalletActionAmount(amt)}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold tabular-nums transition ${
                    walletActionAmount === amt
                      ? "bg-[#0B5ED7] text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  {formatPeso(amt)}
                </button>
              ))}
            </div>
          </div>

          {walletActionError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700"
            >
              {walletActionError}
            </p>
          )}
          {!turnstileReady && (
            <div className="mt-3">
              <TurnstileGate
                label="I-verify bago ituloy"
                onVerified={() => setTurnstileReady(true)}
              />
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={closeWalletAction}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!turnstileReady}
              className="min-h-[44px] rounded-xl bg-[#0B5ED7] text-xs font-bold text-white hover:bg-[#003876] disabled:bg-slate-300 tabular-nums"
            >
              Review {cfg.cta} ({formatPeso(walletActionAmount)})
            </button>
          </div>
        </form>
      </div>
    );
  })() : null;

  const pointsSheetModal = showPointsSheet ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="24K Points Estimate"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
    >
      <div className="w-full max-w-[358px] rounded-[22px] bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#003876]">
            24K Points
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            Demo
          </span>
        </div>
        <p className="mt-2.5 text-base font-bold text-slate-900 tabular-nums">
          May {points24k} points ka. Puwede itong ibawas sa interest:{" "}
          {formatPeso(costs.pointsDiscount)} (estimate).
        </p>
        <p className="mt-1.5 text-xs text-slate-600">
          Sample points lang ito para sa demo. Ang pawn ticket ang opisyal na
          basehan.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowPointsSheet(false)}
            className="min-h-[48px] rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
          >
            Isara
          </button>
          <Link
            href={`/card/${ticket.cardId}?p=${points24k}&q=${ticket.queueNumber}`}
            onClick={() => setShowPointsSheet(false)}
            className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#0B5ED7] text-xs font-bold text-white"
          >
            Buksan ang 24K Card
          </Link>
        </div>
      </div>
    </div>
  ) : null;

  const milestoneRemaining = activePlan.dailyAmount * 3;
  const milestoneSmsText =
    locale === "ceb"
      ? `Maayong buntag Ate Marites! 3 ka adlaw na lang, ${formatPeso(milestoneRemaining)} na lang ang kuwang para matubos ang imong ${ticket.itemName} sa Dec 17!`
      : locale === "en"
        ? `Good morning Ate Marites! Just 3 days left and ${formatPeso(milestoneRemaining)} remaining to redeem your ${ticket.itemName} on Dec 17!`
        : `Magandang umaga Ate Marites! 3 araw na lang, ${formatPeso(milestoneRemaining)} na lang ang kulang para matubos ang ${ticket.itemName} mo sa Dec 17!`;

  const addTicketModal = showAddModal ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Pawn Ticket"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
    >
      <div className="w-full max-w-[366px] rounded-[24px] bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Add Pawn Ticket
          </h2>
          <button
            type="button"
            onClick={() => setShowAddModal(false)}
            className="text-xs font-semibold text-slate-500"
          >
            Isara
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setAddMode("scan")}
            className={`rounded-lg py-1.5 ${
              addMode === "scan"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500"
            }`}
          >
            Scan Ticket (Demo)
          </button>
          <button
            type="button"
            onClick={() => setAddMode("manual")}
            className={`rounded-lg py-1.5 ${
              addMode === "manual"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500"
            }`}
          >
            Manual Entry
          </button>
        </div>

        {addMode === "scan" && (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center">
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#0B5ED7] ring-1 ring-slate-200">
              <Camera className="h-4 w-4" />
              <span>Upload / Take Ticket Photo</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleSimulateScan}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleSimulateScan}
              className="mt-2 block w-full text-xs font-semibold text-[#003876] underline"
            >
              Use Sample Ticket Photo (Demo OCR)
            </button>
            {scanStatus && (
              <p className="mt-2 text-[11px] font-medium text-emerald-700">
                {scanStatus}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSaveNewTicket} className="mt-3 space-y-2.5">
          <input
            type="text"
            required
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Item Name (e.g. Makita Drill / Gold Ring)"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={100}
              required
              value={draftPrincipal}
              onChange={(e) => setDraftPrincipal(e.target.value)}
              placeholder="Principal (₱)"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
            />
            <input
              type="number"
              min={1}
              max={10}
              step="0.5"
              value={draftRate}
              onChange={(e) => setDraftRate(e.target.value)}
              placeholder="Rate % / mo"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={draftDue}
              onChange={(e) => setDraftDue(e.target.value)}
              placeholder="Maturity (e.g. Dec 28)"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <input
              type="number"
              min={1}
              max={120}
              value={draftDaysLeft}
              onChange={(e) => setDraftDaysLeft(e.target.value)}
              placeholder="Days left"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#0B5ED7] text-sm font-bold text-white"
          >
            Review &amp; Save Ticket
          </button>
        </form>
      </div>
    </div>
  ) : null;

  /* =========================================================================
     SCREEN 01 — eCebuana 2.0 Home (Apple HIG + Docked Bottom Nav)
     ========================================================================= */
  if (view === "home") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
        {/* Top White Header (Sticky) */}
        <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white px-5 pb-3 pt-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView("home")}
              className="flex items-center gap-2.5"
            >
              <LhuiLogoMark size={32} />
              <span className="text-lg font-bold tracking-tight text-[#003876]">
                Lhui
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPointsSheet(true)}
                className="inline-flex min-h-[38px] items-center rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 tabular-nums"
              >
                24K: {points24k} pts
              </button>
              <Link
                href="/settings"
                aria-label="Open Settings"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Strictly My Wallet | My Savings Segmented Switcher */}
          <div className="mt-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAccountTab("wallet")}
              className={`rounded-lg py-1.5 transition ${
                accountTab === "wallet"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              My Wallet
            </button>
            <button
              type="button"
              onClick={() => setAccountTab("savings")}
              className={`rounded-lg py-1.5 transition ${
                accountTab === "savings"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              My Savings
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3.5 px-4 py-3.5">
          {/* Hero Balance Card styled as the physical 24K card, with Eye/EyeOff Toggle & ₱ Currency */}
          <section className="relative aspect-[1.586/1] w-full overflow-hidden rounded-[18px] bg-gradient-to-br from-[#06345C] via-[#042442] to-[#02172B] px-5 py-4 text-white shadow-[0_18px_36px_-10px_rgba(2,23,43,0.55)] ring-1 ring-white/10 select-none">
            {/* Subtle metallic sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_28%,rgba(252,231,134,0.16),transparent_58%)]"
            />
            {/* Giant Metallic Gold "24k" Serif Emblem */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-1 top-2 font-serif text-[104px] font-bold leading-[0.86] tracking-[-0.04em] bg-gradient-to-b from-[#FFF1A8] via-[#E5B84B] to-[#AD7A18] bg-clip-text text-transparent drop-shadow-[0_3px_6px_rgba(0,0,0,0.4)]"
            >
              24k
            </span>
            <div className="relative z-10 flex h-full flex-col justify-between">
              {/* Brand mark + masked account number */}
              <div className="flex items-start justify-between">
                <div className="leading-none">
                  <p className="font-serif text-[15px] font-bold tracking-[0.06em] text-white">
                    eLHUI
                  </p>
                  <p className="mt-0.5 text-[8px] font-bold tracking-[0.18em] text-[#E53E3E]">
                    PAWN TO IPON
                  </p>
                </div>
                <span className="rounded-full bg-black/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200 backdrop-blur-xs">
                  •••• 0042
                </span>
              </div>
              {/* Silver EMV Chip */}
              <svg
                width="36"
                height="27"
                viewBox="0 0 42 32"
                fill="none"
                aria-hidden="true"
                className="drop-shadow-xs"
              >
                <defs>
                  <linearGradient id="walletEmvSilver" x1="0" y1="0" x2="42" y2="32">
                    <stop offset="0%" stopColor="#F1F5F9" />
                    <stop offset="50%" stopColor="#CBD5E1" />
                    <stop offset="100%" stopColor="#94A3B8" />
                  </linearGradient>
                </defs>
                <rect
                  x="0.5"
                  y="0.5"
                  width="41"
                  height="31"
                  rx="6"
                  fill="url(#walletEmvSilver)"
                  stroke="#64748B"
                  strokeWidth="1"
                />
                <path
                  d="M14 1v30M28 1v30M1 11h13M28 11h13M1 21h13M28 21h13M14 16h14"
                  stroke="#64748B"
                  strokeWidth="1"
                />
              </svg>
              {/* Balance */}
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <span>
                    {accountTab === "wallet"
                      ? "Wallet Balance"
                      : "Micro Savings Balance"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHideBalance((prev) => !prev)}
                    aria-label="Toggle balance visibility"
                    className="rounded p-0.5 hover:bg-white/10"
                  >
                    {hideBalance ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[28px] font-bold leading-tight tracking-tight tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                    {hideBalance
                      ? "₱ ••••••"
                      : formatPesoExact(
                          accountTab === "wallet" ? walletBalance : savingsBalance
                        )}
                  </p>
                  <span className="shrink-0 text-[11px] font-semibold text-[#F3C969] tabular-nums">
                    {hideBalance
                      ? "Savings: ₱••••"
                      : `Savings: ${formatPesoExact(savingsBalance)}`}
                  </span>
                </div>
              </div>
              {/* Footer: virtual card link + 24K NFC badge */}
              <div className="flex items-center justify-between">
                <span className="truncate pr-2 text-[10px] font-medium uppercase tracking-wider text-slate-300">
                  VISA • View Virtual Card ›
                </span>
                <div className="flex h-[24px] shrink-0 items-center overflow-hidden rounded-[5px] border border-white/70 bg-white/10 text-[9px] font-extrabold italic tracking-tight text-white shadow-xs">
                  <span className="flex h-full items-center bg-[#D92D20] px-1.5">
                    24K
                  </span>
                  <span className="flex h-full items-center bg-[#0B63B2] px-1.5">
                    NFC
                  </span>
                </div>
              </div>
            </div>
          </section>
          {/* Quick Actions 2x3 Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  {
                    label: "Cash In",
                    icon: PlusCircle,
                    onClick: () => openWalletAction("cashin"),
                    highlight: false,
                  },
                  {
                    label: "Receive",
                    icon: QrCode,
                    onClick: () => setView("pass"),
                    highlight: false,
                  },
                  {
                    label: "Send Money",
                    icon: Send,
                    onClick: () => setView("send"),
                    highlight: false,
                  },
                  {
                    label: "Buy Load",
                    icon: Smartphone,
                    onClick: () => openWalletAction("load"),
                    highlight: false,
                  },
                  {
                    label: "Pay Bills",
                    icon: Receipt,
                    onClick: () => openWalletAction("bills"),
                    highlight: false,
                  },
                  {
                    label: "Lhui Pawn",
                    icon: Gem,
                    onClick: () => setView("pawn"),
                    highlight: true,
                  },
                ] as const
              ).map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    className={`flex flex-col items-center justify-center rounded-xl p-2.5 transition ${
                      action.highlight
                        ? "border border-[#0B5ED7] bg-amber-50/80 text-[#003876]"
                        : "border border-transparent bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className={`mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl ${
                        action.highlight
                          ? "bg-amber-400 text-[#003876]"
                          : "bg-blue-50 text-[#0B5ED7]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-xs font-medium">{action.label}</span>
                  </button>
                );
              })}
            </div>
            {walletToast && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800">
                <span>{walletToast}</span>
                <button
                  type="button"
                  onClick={() => setWalletToast(null)}
                  className="shrink-0 text-emerald-700 underline"
                >
                  OK
                </button>
              </div>
            )}
          </section>

          {/* My Pawned Items (Multi-Item Portfolio + Add/Scan Ticket) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  My Pawned Items ({portfolio.length})
                </h2>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Total Remaining: {formatPeso(portfolioTotals.totalOutstanding)}
                  {portfolioTotals.urgentCount > 0
                    ? ` • ${portfolioTotals.urgentCount} nearing deadline`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#003876] px-3 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Ticket</span>
              </button>
            </div>

            {portfolio.map((item) => {
              const itemCosts = calculatePawnCosts({
                principal: item.principal,
                monthlyRate: item.monthlyRate,
                renewals: item.renewals,
                daysLeft: item.daysLeft,
                points24k: item.id === "item-galaxy-a54" ? points24k : 0,
                applyPointsDiscount: item.id === "item-galaxy-a54",
              });
              const itemProg = calculateFundingProgress(
                item.savedAmount,
                itemCosts.redeemToday
              );
              const isUrgent = item.daysLeft <= 14;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPortfolioItem(item)}
                  className={`w-full rounded-2xl border bg-white p-4 text-left shadow-xs transition hover:border-[#0B5ED7] ${
                    isUrgent ? "border-amber-300" : "border-slate-200/80"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5ED7]">
                      {item.itemCategory} • {item.dueDateLabel}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isUrgent
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      {item.daysLeft}d left
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="text-sm font-bold text-slate-900">
                        {item.itemName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        <span className="font-semibold text-slate-800">
                          {formatPeso(itemProg.remainingAmount)} left
                        </span>{" "}
                        • Principal {formatPeso(item.principal)}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0B5ED7]"
                      style={{ width: `${itemProg.fundedPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </section>

          {/* Quick Tools Strip: Calendar, History, Goals, Support */}
          <section className="grid grid-cols-4 gap-2">
            {(
              [
                { href: "/tools?tab=calendar", label: "Calendar", icon: Calendar },
                { href: "/tools?tab=history", label: "History", icon: History },
                { href: "/tools?tab=goals", label: "Goals", icon: PiggyBank },
                { href: "/tools?tab=support", label: "Support", icon: HelpCircle },
              ] as const
            ).map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.label}
                  href={tool.href}
                  className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200/80 bg-white px-2 text-[11px] font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                >
                  <Icon className="h-4 w-4 text-[#0B5ED7]" />
                  <span>{tool.label}</span>
                </Link>
              );
            })}
          </section>

          <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
            <span>{accountProfile.fullName} • Demo</span>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Docked Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white px-3 pb-3 pt-2"
        >
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setView("home")}
              className="flex flex-col items-center justify-center rounded-xl py-1 font-semibold text-[#0B5ED7]"
            >
              <Home className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Home</span>
            </button>
            <button
              type="button"
              onClick={() => setView("pawn")}
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <Gem className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Lhui Pawn</span>
            </button>
            <Link
              href={`/card/${extractCardRouteId(accountProfile.cardNumber)}?p=${points24k}&q=${ticket.queueNumber}`}
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <Award className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">24K NFC</span>
            </Link>
            <Link
              href="/branches"
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <MapPin className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Branches</span>
            </Link>
          </div>
        </nav>
        {pointsSheetModal}
        {addTicketModal}
        {walletActionModal}
      </main>
    );
  }

  /* =========================================================================
     SCREEN 01B — Lhui Pawn Hub (Manage All Pawned Items)
     ========================================================================= */
  if (view === "pawn") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
        <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between px-4 pb-3 pt-4">
            <button
              type="button"
              onClick={() => setView("home")}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0B5ED7]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Home</span>
            </button>
            <span className="text-sm font-bold text-slate-900">Lhui Pawn</span>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#003876] px-3 text-xs font-bold text-white hover:bg-[#0B5ED7]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-3 px-4 py-3 pb-24">
          {/* Combined Overview Card */}
          <section className="rounded-2xl bg-[#003876] p-4 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                Total Remaining ({portfolio.length} items)
              </span>
              {portfolioTotals.urgentCount > 0 && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#003876]">
                  {portfolioTotals.urgentCount} nearing due
                </span>
              )}
            </div>
            <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
              {formatPeso(portfolioTotals.totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-blue-100">
              Tap any item below to view True Cost or update its Ipon Plan.
            </p>
          </section>

          {/* All Pawned Items List */}
          <section className="space-y-2.5">
            {portfolio.map((item) => {
              const itemCosts = calculatePawnCosts({
                principal: item.principal,
                monthlyRate: item.monthlyRate,
                renewals: item.renewals,
                daysLeft: item.daysLeft,
                points24k: item.id === "item-galaxy-a54" ? points24k : 0,
                applyPointsDiscount: item.id === "item-galaxy-a54",
              });
              const itemProg = calculateFundingProgress(
                item.savedAmount,
                itemCosts.redeemToday
              );
              const isUrgent = item.daysLeft <= 14;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white p-4 shadow-xs ${
                    isUrgent ? "border-amber-300" : "border-slate-200/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-sm font-bold text-slate-900">
                        {item.itemName}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        Due {item.dueDateLabel} • Principal{" "}
                        {formatPeso(item.principal)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isUrgent
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <Clock className="h-3 w-3 shrink-0" />
                      {item.daysLeft}d left
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between text-xs tabular-nums">
                    <span className="font-bold text-[#003876]">
                      {formatPeso(itemProg.remainingAmount)} remaining
                    </span>
                    <span className="text-slate-500">
                      {itemProg.fundedPct}% saved
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#0B5ED7]"
                      style={{ width: `${itemProg.fundedPct}%` }}
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectPortfolioItem(item)}
                      className="min-h-[38px] rounded-xl bg-blue-50 px-3 text-xs font-bold text-[#003876] hover:bg-blue-100"
                    >
                      True Cost
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveItemId(item.id);
                        setTicket((prev) => ({
                          ...prev,
                          itemName: item.itemName,
                          principal: item.principal,
                          monthlyRate: item.monthlyRate,
                          renewals: item.renewals,
                          daysLeft: item.daysLeft,
                          dueDateLabel: item.dueDateLabel,
                          savedAmount: item.savedAmount,
                          aiValueLow: item.aiValueLow,
                          aiValueHigh: item.aiValueHigh,
                          workCritical: item.workCritical,
                        }));
                        setView("plan");
                      }}
                      className="min-h-[38px] rounded-xl bg-[#0B5ED7] px-3 text-xs font-bold text-white hover:bg-[#003876]"
                    >
                      Ipon Plan
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>

        {/* Docked Bottom Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white px-3 pb-3 pt-2"
        >
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setView("home")}
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <Home className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Home</span>
            </button>
            <button
              type="button"
              onClick={() => setView("pawn")}
              className="flex flex-col items-center justify-center rounded-xl py-1 font-semibold text-[#0B5ED7]"
            >
              <Gem className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Lhui Pawn</span>
            </button>
            <Link
              href={`/card/${extractCardRouteId(accountProfile.cardNumber)}?p=${points24k}&q=${ticket.queueNumber}`}
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <Award className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">24K NFC</span>
            </Link>
            <Link
              href="/branches"
              className="flex flex-col items-center justify-center rounded-xl py-1 text-slate-400 hover:text-slate-600"
            >
              <MapPin className="mb-0.5 h-5 w-5" />
              <span className="text-[11px]">Branches</span>
            </Link>
          </div>
        </nav>

        {addTicketModal}
      </main>
    );
  }

  /* =========================================================================
     SCREEN 02 — Send Money & Pawn Pay
     ========================================================================= */
  if (view === "send") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
        <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between px-4 pb-1 pt-4 text-xs font-semibold text-[#0B5ED7]">
            <button
              type="button"
              onClick={() => setView("home")}
              className="inline-flex items-center gap-0.5"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Home</span>
            </button>
            <span>Fees &amp; Limits</span>
          </div>
          <div className="px-5 pb-3.5 pt-1">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Send Money
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Where do you want to send or apply funds?
            </p>
          </div>
        </header>

        <div className="flex-1 space-y-4 px-4 py-3.5 pb-24">
          {walletToast && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <span>{walletToast}</span>
              <button
                type="button"
                onClick={() => setWalletToast(null)}
                className="shrink-0 text-emerald-700 underline"
              >
                OK
              </button>
            </div>
          )}

          <div>
            <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              ECEBUANA ACCOUNTS
            </p>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <button
                type="button"
                onClick={() => openWalletAction("send_wallet")}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B5ED7]">
                  <Wallet className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900">
                    Other eCebuana Wallet
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    Instant transfer • Zero fee
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => openWalletAction("send_savings")}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B5ED7]">
                  <PiggyBank className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900">
                    eCebuana Micro Savings
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    Start at ₱50 • #LahatKasama savings
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => openWalletAction("send_pickup")}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B5ED7]">
                  <Building2 className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900">
                    Cash Pickup (3,500+ Branches)
                  </div>
                  <div className="truncate text-xs text-slate-500">
                    Claimable nationwide via Cebuana Lhuillier
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              OTHER BANKS &amp; E-WALLETS
            </p>
            <button
              type="button"
              onClick={() => openWalletAction("send_instapay")}
              className="flex w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 text-left shadow-xs transition hover:bg-slate-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Landmark className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900">
                  Send to Other Banks (InstaPay)
                </div>
                <div className="text-xs text-slate-500">
                  BDO, BPI, GCash, Maya, and 50+ banks
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          </div>

          {/* Pawn Redemption Bridge */}
          <div>
            <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              PAWN REDEMPTION • TUBOS PLAN
            </p>
            <div className="rounded-2xl bg-gradient-to-br from-[#003876] to-[#0A529E] p-4 text-white shadow-md">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                <span className="uppercase tracking-wide text-amber-300">
                  TUBOS INSTALLMENT
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-white">
                  Earn +50 24K pts
                </span>
              </div>
              <div className="text-base font-bold tabular-nums">
                Maghulog ng {formatPeso(activePlan.dailyAmount)} sa Tubos Plan
              </div>
              <p className="mt-1 text-xs leading-relaxed text-blue-100 tabular-nums">
                Instant 1-tap deduction from your eCebuana Wallet (
                {formatPesoExact(walletBalance)}) toward your{" "}
                <span className="font-semibold text-white">{ticket.itemName}</span>{" "}
                balance (Demo).
              </p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[11px] text-blue-100 tabular-nums">
                  <span>
                    {formatPeso(progress.savedAmount)} saved of{" "}
                    {formatPeso(progress.targetAmount)}
                  </span>
                  <span className="font-semibold text-amber-300">
                    {formatPeso(progress.remainingAmount)} left
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${progress.fundedPct}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDepositChannel("eCebuana Wallet")}
                className="mt-3.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-[#003876] transition hover:bg-amber-300 tabular-nums"
              >
                <span>
                  Maghulog ng {formatPeso(activePlan.dailyAmount)} Ngayon (Demo)
                </span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {depositToast && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{depositToast}</span>
            </div>
          )}
        </div>
        {depositConfirmModal}
        {walletActionModal}
      </main>
    );
  }

  /* =========================================================================
     SCREEN 05 — Lhui True Cost (Synced ₱5,368 − ₱1,500 = ₱3,868 Bridge)
     ========================================================================= */
  if (view === "truecost") {
    const trapMax = Math.max(1, costs.renewalTrapSteps[2]?.cumulativeFees ?? 3345);
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
        <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <button
              type="button"
              onClick={() => setView("pawn")}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0B5ED7]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Lhui Pawn</span>
            </button>
            <span className="text-sm font-bold text-slate-900">True Cost</span>
            <div className="flex items-center gap-1.5">
              {voiceEnabled && speechSupported && (
                <button
                  type="button"
                  onClick={() =>
                    speakSummary(
                      `Gross redemption ay ${costs.redeemToday} pesos. Less ${progress.savedAmount} pesos naipon, ${progress.remainingAmount} pesos na lang ang kulang.`
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    speaking
                      ? "bg-[#0B5ED7] text-white"
                      : "bg-blue-50 text-[#0B5ED7] hover:bg-blue-100"
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{speaking ? "Playing..." : "Listen"}</span>
                </button>
              )}
              <Link
                href="/settings"
                aria-label="Open Settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        <div className="flex-1 space-y-3 px-4 py-3 pb-20">
          {/* Quick Item Switcher when managing multiple pawned items */}
          {portfolio.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {portfolio.map((item) => {
                const active = item.id === activeItemId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPortfolioItem(item)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[#003876] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item.itemName}
                  </button>
                );
              })}
            </div>
          )}

          {/* Simplified Hero True Cost Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {locale === "ceb"
                  ? "KUWANG PARA LUKATON"
                  : locale === "en"
                    ? "REMAINING TO REDEEM"
                    : "KULANG PARA TUBUSIN"}
              </span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#0B5ED7] tabular-nums">
                {ticket.itemName}
              </span>
            </div>

            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-3xl font-bold tracking-tight text-[#003876] tabular-nums">
                {formatPeso(progress.remainingAmount)}
              </span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Est. ₱7.5k–₱8.5k
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600 tabular-nums">
              <span>
                Net: <strong className="text-slate-900">{formatPeso(costs.redeemToday)}</strong>
              </span>
              <span className="text-emerald-700 font-medium">
                Ipon: –{formatPeso(progress.savedAmount)}
              </span>
              {apply24kDiscount && (
                <span className="text-emerald-700 font-medium">
                  24K: –{formatPeso(costs.pointsDiscount)}
                </span>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 tabular-nums">
              {locale === "ceb"
                ? `Renew karon: ${formatPeso(costs.renewToday)} (utang ${formatPeso(costs.principal)} gihapon)`
                : locale === "en"
                  ? `Renew today: ${formatPeso(costs.renewToday)} (principal still ${formatPeso(costs.principal)})`
                  : `Renew ngayon: ${formatPeso(costs.renewToday)} (utang ${formatPeso(costs.principal)} pa rin)`}
            </div>
          </section>

          {/* Compact Renewal Trap Summary */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="uppercase tracking-wider text-slate-400">
                RENEWAL TRAP
              </span>
              <span className="text-red-600 tabular-nums">
                {ticket.renewals}x Paid • {formatPeso(costs.paidSoFarOnRenewals)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {interpolate(t.renewalTrapCaption, {
                paid: formatPeso(costs.paidSoFarOnRenewals),
                principal: formatPeso(costs.principal),
              })}
            </p>
            <div className="mt-2.5 space-y-1.5 text-xs">
              {costs.renewalTrapSteps.slice(1).map((step) => {
                const isNow = step.renewalCount === ticket.renewals;
                const widthPct = Math.round((step.cumulativeFees / trapMax) * 100);
                return (
                  <div key={step.renewalCount} className="flex items-center gap-2">
                    <span
                      className={`w-20 shrink-0 ${
                        isNow ? "font-bold text-slate-900" : "text-slate-500"
                      }`}
                    >
                      {step.renewalCount === 2 ? "Now (2nd)" : "3rd Renew"}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          isNow ? "bg-red-500" : "bg-red-800"
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span
                      className={`w-14 shrink-0 text-right tabular-nums ${
                        isNow ? "font-bold text-red-600" : "text-slate-600"
                      }`}
                    >
                      {formatPeso(step.cumulativeFees)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Collapsible Maturity, PD 114 Grace & Simple Terms */}
          <section className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
            <button
              type="button"
              onClick={() => setShowGlossary((p) => !p)}
              className="flex w-full items-center justify-between text-left"
            >
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Maturity ({ticket.dueDateLabel}) &amp; PD 114 Grace
                </p>
                <p className="text-[11px] text-slate-500">
                  Tap for full breakdown, +90d grace, and simple terms
                </p>
              </div>
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-[#0B5ED7] transition-transform ${
                  showGlossary ? "rotate-90" : ""
                }`}
              />
            </button>

            {showGlossary && (
              <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3">
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {formatPeso(costs.principal)} principal +{" "}
                  {formatPeso(costs.monthlyInterest * 2)} interest +{" "}
                  {formatPeso(costs.mailingFee)} mail
                  {apply24kDiscount
                    ? ` – ${formatPeso(costs.pointsDiscount)} (24K Pts)`
                    : ""}
                </p>
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-xl bg-slate-50 p-2">
                    <p className="font-bold text-slate-900">Pawn Date</p>
                    <p className="text-slate-500">Sep 20</p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2">
                    <p className="font-bold text-amber-900">30d Maturity</p>
                    <p className="text-amber-800">{ticket.dueDateLabel}</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 p-2">
                    <p className="font-bold text-[#003876]">+90d Grace</p>
                    <p className="text-[#0B5ED7]">Mar 20</p>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs text-slate-600">
                  <p>
                    <strong>Principal:</strong> Ang aktwal na halagang hiniram mo.
                  </p>
                <p>
                  <strong>Renewal:</strong> Bayad sa interes at fees lang; hindi
                  nababawasan ang principal.
                </p>
                  <p>
                    <strong>90-Day Grace Period (PD 114):</strong> Palugit bago
                    ang auction. Kung ma-auction, burado na ang utang (walang
                    habol).
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Sticky Bottom CTA + Regulatory Note */}
        <footer className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white/95 px-4 pb-4 pt-2.5 backdrop-blur">
          <p className="mb-2 text-center text-[10px] text-slate-400">
            Estimate only. Pawn ticket ang opisyal na basehan (PD 114 &amp; BSP).
          </p>
          <button
            type="button"
            onClick={() => setView("plan")}
            className="w-full rounded-xl bg-[#0B5ED7] py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#003876]"
          >
            {locale === "ceb"
              ? "Pagpili og Ipon Plan"
              : locale === "en"
                ? "Choose Savings Plan"
                : "Pumili ng Ipon Plan"}
          </button>
        </footer>
      </main>
    );
  }

  /* =========================================================================
     SCREEN 06 — Income Plans & Contextual Income / Debt-Trap Guard
     ========================================================================= */
  if (view === "plan") {
    const confirmLabel =
      ticket.selectedPlan === "light"
        ? `Simulan ang Light Plan (${formatPeso(180)}/araw)`
        : ticket.selectedPlan === "fast"
          ? `Simulan ang Fast Plan (${formatPeso(450)}/araw)`
          : `Simulan ang Balanced Plan (${formatPeso(260)}/araw)`;

    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
        <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white">
          <div className="flex items-center justify-between px-4 pb-2.5 pt-4">
            <button
              type="button"
              onClick={() => setView("truecost")}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0B5ED7]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>True Cost</span>
            </button>
            <span className="text-sm font-bold text-slate-900">Ipon Plan</span>
            <div className="flex items-center gap-1.5">
              {voiceEnabled && speechSupported && (
                <button
                  type="button"
                  onClick={() =>
                    speakSummary(
                      `Base sa kita mo na ${ticket.dailyIncome} pesos kada araw, mas ligtas ang Balanced Plan na 260 pesos per day para buo ang tubos sa Dec 17.`
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    speaking
                      ? "bg-[#0B5ED7] text-white"
                      : "bg-blue-50 text-[#0B5ED7] hover:bg-blue-100"
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{speaking ? "Playing..." : "Listen"}</span>
                </button>
              )}
              <Link
                href="/settings"
                aria-label="Open Settings"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        <div className="flex-1 space-y-3 px-4 py-3">
          {/* Contextual Income Guard / Debt-Trap Guard */}
          {ticket.selectedPlan === "fast" ? (
            <section className="rounded-2xl border border-red-200 bg-red-50 p-3.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-red-700">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  DEBT-TRAP GUARD
                </span>
                <span>&gt;50% kita + {ticket.renewals} renewals</span>
              </div>
              <p className="text-xs leading-snug text-red-900">
                Masyadong mabigat ang{" "}
                <strong>
                  Fast Plan ({activePlan.incomePct}% ng{" "}
                  {formatPeso(ticket.dailyIncome)}/day kita)
                </strong>
                . Baka kapusin ang sari-sari puhunan mo at mauwi ulit sa renewal.
              </p>
              <div className="mt-2.5">
                {!incomeAck ? (
                  <button
                    type="button"
                    onClick={() => setIncomeAck(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Naiintindihan ko</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Naunawaan ng user</span>
                  </span>
                )}
              </div>
            </section>
          ) : ticket.selectedPlan === "light" ? (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-emerald-800">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  INCOME GUARD ACTIVE
                </span>
                <span>Pinakamagaan sa kita</span>
              </div>
              <p className="text-xs leading-snug text-emerald-900">
                Pinoprotektahan ng{" "}
                <strong>
                  Light Plan ({activePlan.incomePct}% ng{" "}
                  {formatPeso(ticket.dailyIncome)}/day kita)
                </strong>{" "}
                ang daily puhunan mo. Tandaan: aabot ito ng{" "}
                <strong>{activePlan.daysNeeded} araw</strong> — kailangan ng{" "}
                <strong>₱628 top-up</strong> bago ang Dec 20 deadline.
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-emerald-800">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  INCOME GUARD ACTIVE
                </span>
                <span>Ligtas sa puhunan</span>
              </div>
              <p className="text-xs leading-snug text-emerald-900">
                Pinoprotektahan ng{" "}
                <strong>
                  Balanced Plan ({activePlan.incomePct}% ng{" "}
                  {formatPeso(ticket.dailyIncome)}/day kita)
                </strong>{" "}
                ang daily puhunan mo habang buo ang tubos sa Dec 17, 3 araw bago
                mag-Dec 20.
              </p>
            </section>
          )}

          <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 tabular-nums">
            BASE SA KITA MO: {formatPeso(ticket.dailyIncome)} / DAY • TARGET{" "}
            {formatPeso(progress.remainingAmount)}
          </p>

          {/* 3 Radio Plan Cards */}
          <div className="space-y-2.5">
            {plans.map((plan) => {
              const isSelected = ticket.selectedPlan === plan.id;
              const isFast = plan.id === "fast";
              const isLight = plan.id === "light";

              const title = isLight
                ? `Light — ${formatPeso(plan.dailyAmount)} / day`
                : isFast
                  ? `Fast — ${formatPeso(plan.dailyAmount)} / day`
                  : `Balanced — ${formatPeso(plan.dailyAmount)} / day`;

              const badge = isLight
                ? `${plan.incomePct}% • Safe`
                : isFast
                  ? `${plan.incomePct}% • High Risk`
                  : `Recommended • ${plan.incomePct}%`;

              const badgeClass = isLight
                ? "bg-emerald-50 text-emerald-700"
                : isFast
                  ? "bg-red-50 text-red-700"
                  : "bg-blue-50 text-[#0B5ED7]";

              const desc = isLight
                ? "22 araw • Magaan sa bulsa, pero kulang ng ₱628 sa Dec 20 deadline (kailangan ng top-up)."
                : isFast
                  ? "9 araw • Tapos sa Dec 11, pero lampas 50% ng daily kita — risky sa puhunan."
                  : `15 araw × ${formatPeso(plan.dailyAmount)} (+ ${formatPeso(
                      progress.savedAmount
                    )} ipon mo) = Buong tubos sa Dec 17 bago ang Dec 20 deadline.`;

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`flex w-full items-start gap-3 rounded-2xl border bg-white p-3.5 text-left shadow-xs transition ${
                    isSelected
                      ? isFast
                        ? "border-red-500 ring-2 ring-red-100"
                        : "border-[#0B5ED7] ring-2 ring-blue-100"
                      : "border-slate-200/80 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                      isSelected
                        ? isFast
                          ? "border-red-600"
                          : "border-[#0B5ED7]"
                        : "border-slate-300"
                    }`}
                  >
                    {isSelected && (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isFast ? "bg-red-600" : "bg-[#0B5ED7]"
                        }`}
                      />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badgeClass}`}
                      >
                        {badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-snug text-slate-500">
                      {desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Flexible Income & Skip-Day Recalculator */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Flexible Income Planner
              </span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-semibold">
                {(["daily", "weekly"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCadence(c)}
                    className={`rounded-md px-2 py-0.5 capitalize ${
                      cadence === c
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <label className="block">
                <span className="text-[11px] text-slate-500">
                  Daily Income (₱)
                </span>
                <input
                  type="number"
                  min={100}
                  value={ticket.dailyIncome}
                  onChange={(e) =>
                    setTicket((prev) => ({
                      ...prev,
                      dailyIncome: Math.max(100, Number(e.target.value) || 800),
                    }))
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 font-semibold text-slate-900 tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500">
                  Essential Expenses (₱)
                </span>
                <input
                  type="number"
                  min={0}
                  value={dailyExpenses}
                  onChange={(e) =>
                    setDailyExpenses(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 font-semibold text-slate-900 tabular-nums"
                />
              </label>
            </div>

            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              Disposable: <strong>{formatPeso(incomeRec.disposable)}/day</strong>{" "}
              • Safe suggestion:{" "}
              <strong className="text-[#003876]">
                {formatPeso(incomeRec.recommendedDaily)}/day
              </strong>
            </p>

            {(() => {
              const flex = calculateFlexibleTargetDate({
                remainingAmount: progress.remainingAmount,
                contributionAmount:
                  cadence === "weekly"
                    ? activePlan.dailyAmount * 7
                    : activePlan.dailyAmount,
                cadence,
                skippedDays,
              });
              return (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="text-slate-700 tabular-nums">
                    Target date: <strong>{flex.targetDateLabel}</strong> (
                    {skippedDays} skipped)
                  </span>
                  <button
                    type="button"
                    onClick={() => setSkippedDays((d) => d + 1)}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B5ED7] ring-1 ring-slate-200"
                  >
                    Skip 1 Day
                  </button>
                </div>
              );
            })()}
          </section>

          {/* Simulated Partial Ipon Strip (Demo) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 tabular-nums">
                Partial Ipon ({progress.fundedPct}% •{" "}
                {formatPeso(progress.savedAmount)} /{" "}
                {formatPeso(progress.targetAmount)})
              </span>
              <span className="text-[11px] text-slate-400">Demo</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(["GCash", "Maya", "eCebuana Wallet"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  disabled={risk.requiresIncomeAck && !incomeAck}
                  onClick={() => setPendingDepositChannel(ch)}
                  className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-semibold text-[#0B5ED7] hover:bg-blue-100 disabled:opacity-40"
                >
                  +{formatPeso(activePlan.dailyAmount)}{" "}
                  {ch === "eCebuana Wallet" ? "eCebuana" : ch}
                </button>
              ))}
            </div>
            {depositToast && (
              <p className="mt-2 text-[11px] font-medium text-emerald-700">
                {depositToast}
              </p>
            )}
          </div>

          {/* Turnstile verification before creating Branch Handoff Pass */}
          {!turnstileReady && (
            <TurnstileGate
              label="I-verify bago gumawa ng Branch Pass"
              onVerified={() => setTurnstileReady(true)}
            />
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <footer className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={risk.requiresIncomeAck && !incomeAck}
            onClick={() => {
              markHasSavedData();
              void syncPassToServer({
                ...ticket,
                branchName: selectedBranch.name,
              });
              setView("pass");
            }}
            className="w-full rounded-xl bg-[#0B5ED7] py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#003876] disabled:bg-slate-300"
          >
            {confirmLabel}
          </button>
        </footer>
        {depositConfirmModal}
      </main>
    );
  }

  /* =========================================================================
     SCREEN 07 — Branch Pass, SMS Milestone Bubble & Auto-Roll Micro Savings
     ========================================================================= */
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col bg-[#F4F6F9]">
      <header className="sticky top-0 z-20 shrink-0 border-b border-slate-100 bg-white">
        <div className="flex items-center justify-between px-4 pb-2.5 pt-4">
          <button
            type="button"
            onClick={() => setView("plan")}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#0B5ED7]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Plan</span>
          </button>
          <span className="text-sm font-bold text-slate-900">Branch Pass</span>
          <button
            type="button"
            onClick={() => setView("home")}
            className="rounded-lg px-2 py-1 text-xs font-bold text-[#0B5ED7] hover:bg-blue-50"
          >
            Done
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-3 px-4 py-3 pb-24">
        {/* QR Redemption Pass */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center shadow-xs">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#003876]">
              ECEBUANA HANDOFF PASS
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
              Queue #{ticket.queueNumber} • Ready
            </span>
          </div>

          <div className="inline-flex rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <QRCodeSVG
              value={`https://ecebuana-lhui.vercel.app/branch?code=${ticket.passCode}`}
              size={116}
              fgColor="#0F172A"
            />
          </div>

          <div className="mt-2.5 font-mono text-xl font-bold tracking-widest text-slate-900 tabular-nums">
            {ticket.passCode}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B5ED7]">
            Dec 17 Redemption Day • Est. {selectedBranch.estimatedWaitMins} min wait
          </div>
          <p className="mt-1.5 text-xs font-semibold text-slate-800">
            {selectedBranch.name} • {ticket.slotTime} Slot
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {selectedBranch.address} (Sample data)
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/branches"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <MapPin className="h-3.5 w-3.5 text-[#0B5ED7]" />
              <span>Palitan ang branch</span>
            </Link>
            <Link
              href={`/branch?code=${ticket.passCode}`}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-[#003876] hover:bg-slate-200"
            >
              <span>Teller Console</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => triggerDemoQueueAlert(ticket.queueNumber, "Counter 2")}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <span>Test Queue Alert</span>
            </button>
          </div>
        </section>

        {/* Authentic SMS Bubble Preview (Follows Settings language) */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <MessageSquare className="h-3.5 w-3.5 text-[#0B5ED7]" />
              SMS MILESTONE NUDGE
            </span>
            <Link
              href="/settings"
              className="text-[11px] font-semibold text-[#0B5ED7]"
            >
              {locale === "ceb"
                ? "Bisaya"
                : locale === "en"
                  ? "English"
                  : "Taglish"}{" "}
              (Settings)
            </Link>
          </div>

          <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
            <div className="mb-0.5 text-[10px] font-bold text-[#003876]">
              Cebuana Lhuillier • Dec 14 (3 days before tubos • Demo)
            </div>
            &ldquo;{milestoneSmsText}&rdquo;
          </div>
        </section>

        {/* Tubos-to-Ipon Graduation Card with Auto-Roll Toggle */}
        <section className="rounded-2xl bg-gradient-to-br from-[#003876] to-[#0A529E] p-4 text-white shadow-md">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            TUBOS-TO-IPON • #LAHATKASAMA
          </div>
          <div className="mt-0.5 text-sm font-bold">
            Graduate to eCebuana Micro Savings
          </div>
          <p className="mt-1 text-xs leading-snug text-blue-100">
            Start at ₱50 with 1 valid ID, zero maintaining balance — para may
            emergency fund ka na pagkatapos matubos.
          </p>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/15 pt-2.5">
            <span className="text-xs font-medium text-white tabular-nums">
              Auto-roll {formatPeso(activePlan.dailyAmount)}/day into Micro
              Savings after tubos
            </span>
            <button
              type="button"
              onClick={handleToggleAutoRoll}
              aria-label="Toggle auto-roll savings"
              className={`h-6 w-11 shrink-0 rounded-full p-0.5 transition ${
                autoRollMicro ? "bg-amber-400" : "bg-white/25"
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  autoRollMicro ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* Expandable Authorized Representative Checklist */}
        <section className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <button
            type="button"
            onClick={() => setShowRepChecklist((p) => !p)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#0B5ED7]" />
              <span>Authorized Representative Checklist</span>
            </span>
            <ChevronRight
              className={`h-4 w-4 text-slate-400 transition-transform ${
                showRepChecklist ? "rotate-90" : ""
              }`}
            />
          </button>

          {showRepChecklist && (
            <ul className="mt-2.5 divide-y divide-slate-100 border-t border-slate-100 pt-1">
              {[t.repItem1, t.repItem2, t.repItem3].map((item, idx) => (
                <li key={item}>
                  <button
                    type="button"
                    onClick={() =>
                      setRepChecked((prev) => {
                        const copy: [boolean, boolean, boolean] = [...prev];
                        copy[idx] = !copy[idx];
                        return copy;
                      })
                    }
                    className="flex w-full items-center gap-2.5 py-2 text-left text-xs text-slate-700"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        repChecked[idx]
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {repChecked[idx] && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span>{item}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="text-center text-[10px] text-slate-400">{t.disclaimer}</p>
      </div>
    </main>
  );
}
