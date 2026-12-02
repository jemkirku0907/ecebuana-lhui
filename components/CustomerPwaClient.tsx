"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  Wallet,
} from "lucide-react";
import {
  INITIAL_CARD_STATE,
  MARITES_TICKET,
  type CardState,
  type PawnTicketDemo,
  type SupportedLocale,
} from "@/lib/demoData";
import { calculatePawnCosts, formatPeso, formatPesoExact } from "@/lib/cost";
import {
  buildIponPlans,
  calculateFundingProgress,
  type PlanTier,
} from "@/lib/plan";
import { evaluateDebtTrapRisk } from "@/lib/risk";
import { getDictionary, interpolate } from "@/lib/i18n";
import { apiUrl } from "@/lib/basePath";

type ScreenView = "home" | "send" | "truecost" | "plan" | "pass";
type AccountTab = "wallet" | "savings" | "pawn";
type SmsTab = "3d" | "1d" | "due";

export function CustomerPwaClient() {
  const searchParams = useSearchParams();
  const initialViewParam = searchParams.get("view") as ScreenView | null;
  const urlPts = Number(searchParams.get("pts") ?? "");
  const urlApply24k = searchParams.get("apply24k") === "1";

  const [view, setView] = useState<ScreenView>(() => {
    if (
      initialViewParam === "home" ||
      initialViewParam === "send" ||
      initialViewParam === "truecost" ||
      initialViewParam === "plan" ||
      initialViewParam === "pass"
    ) {
      return initialViewParam;
    }
    return urlApply24k ? "truecost" : "home";
  });

  const [accountTab, setAccountTab] = useState<AccountTab>("wallet");
  const [locale, setLocale] = useState<SupportedLocale>("tl");
  const [ticket, setTicket] = useState<PawnTicketDemo>(MARITES_TICKET);
  const [walletBalance, setWalletBalance] = useState<number>(1000);
  const [savingsBalance, setSavingsBalance] = useState<number>(3047.78);
  const [points24k, setPoints24k] = useState<number>(
    Number.isFinite(urlPts) && urlPts > 0 ? urlPts : INITIAL_CARD_STATE.points
  );
  const [apply24kDiscount, setApply24kDiscount] = useState<boolean>(true);
  const [incomeAck, setIncomeAck] = useState<boolean>(false);
  const [smsTab, setSmsTab] = useState<SmsTab>("3d");
  const [depositToast, setDepositToast] = useState<string | null>(null);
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
    if (!Number.isFinite(urlPts) || urlPts <= 0) {
      syncCardPoints();
    }
  }, [syncCardPoints, urlPts]);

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

  const handleSelectPlan = (tier: PlanTier) => {
    const next = { ...ticket, selectedPlan: tier };
    setTicket(next);
    if (tier !== "fast") setIncomeAck(false);
    syncPassToServer(next);
  };

  const handlePartialIponDeposit = (
    channel: "eCebuana Wallet" | "GCash" | "Maya"
  ) => {
    const amount = activePlan.dailyAmount;
    const nextSaved = Math.min(costs.redeemToday, ticket.savedAmount + amount);
    const next = { ...ticket, savedAmount: nextSaved };
    setTicket(next);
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

  const handleToggleMicroSavings = () => {
    const enrolled = !ticket.microSavingsEnrolled;
    const next = { ...ticket, microSavingsEnrolled: enrolled };
    setTicket(next);
    if (enrolled) {
      setSavingsBalance((prev) => prev + 50);
    }
    syncPassToServer(next);
  };

  const handleResetDemo = async () => {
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
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale === "en" ? "en-PH" : "fil-PH";
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  };

  const smsText = useMemo(() => {
    const vars = {
      dueDate: ticket.dueDateLabel,
      remaining: formatPeso(progress.remainingAmount),
      item: ticket.itemName,
      passCode: ticket.passCode,
      branch: ticket.branchName,
    };
    if (smsTab === "3d") return interpolate(t.smsBody3Days, vars);
    if (smsTab === "1d") return interpolate(t.smsBody1Day, vars);
    return interpolate(t.smsBodyDue, vars);
  }, [smsTab, t, ticket, progress.remainingAmount]);

  /* =========================================================================
     SCREEN 01 — eCebuana 2.0 Home (Apple HIG)
     ========================================================================= */
  if (view === "home") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[390px] flex-col justify-between bg-[#F2F2F7] px-5 pb-6 pt-5">
        <div className="space-y-4">
          {/* Brand Top Bar (Figma 1:11) */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-[30px] w-[30px] items-center justify-center rounded-[8px] bg-[#073866] text-[17px] font-bold text-white">
                C
              </div>
              <span className="text-[20px] font-bold tracking-[-0.5px] text-[#073866]">
                eCebuana
              </span>
            </div>

            <Link
              href={`/card/${ticket.cardId}?p=${points24k}&q=${ticket.queueNumber}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5EA] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1C1C1E] active:opacity-80 tabular-nums"
            >
              <span className="h-[7px] w-[7px] rounded-full bg-[#F5B700]" />
              <span>24K • {points24k} pts</span>
            </Link>
          </header>

          {/* Account Segmented Control (Figma 1:20) */}
          <div className="grid grid-cols-3 gap-[2px] rounded-[10px] bg-[#E5E5EA] p-[3px] text-[12px]">
            <button
              type="button"
              onClick={() => setAccountTab("wallet")}
              className={`rounded-[8px] py-[7px] font-semibold transition ${
                accountTab === "wallet"
                  ? "bg-white text-[#1C1C1E] shadow-xs"
                  : "font-medium text-[#636366]"
              }`}
            >
              My Wallet
            </button>
            <button
              type="button"
              onClick={() => setAccountTab("savings")}
              className={`rounded-[8px] py-[7px] font-semibold transition ${
                accountTab === "savings"
                  ? "bg-white text-[#1C1C1E] shadow-xs"
                  : "font-medium text-[#636366]"
              }`}
            >
              My Savings
            </button>
            <button
              type="button"
              onClick={() => setView("truecost")}
              className="rounded-[8px] py-[7px] font-semibold text-[#0B63B2] transition active:bg-white/60"
            >
              Lhui Pawn
            </button>
          </div>

          {/* eCebuana Wallet Hero Card (Figma 1:27) */}
          <section className="ecebuana-hero-card flex h-[168px] flex-col justify-between rounded-[24px] px-[22px] pb-[18px] pt-5 text-white">
            <div className="flex items-center justify-between text-[12px] text-[#C5E1FA]">
              <span className="font-medium">
                {accountTab === "savings"
                  ? "Micro Savings (#LahatKasama)"
                  : "Wallet Balance"}
              </span>
              <span className="tracking-[1px] tabular-nums">•••• 0042</span>
            </div>

            <p className="text-[34px] font-bold leading-none tracking-[-0.8px] text-white tabular-nums">
              PHP{" "}
              {(accountTab === "savings"
                ? savingsBalance
                : walletBalance
              ).toLocaleString("en-PH", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>

            <div className="flex items-center justify-between border-t border-[#2E7CC4]/70 pt-2.5 text-[12px]">
              <span className="font-medium text-white">
                VISA • View Virtual Card ›
              </span>
              <span className="text-[11px] font-semibold text-[#F5B700] tabular-nums">
                {accountTab === "savings"
                  ? "0 maintaining"
                  : `Savings: ${formatPesoExact(savingsBalance)}`}
              </span>
            </div>
          </section>

          {/* Quick Actions 2x3 Card (Figma 1:35) */}
          <section className="rounded-[22px] bg-white p-4">
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setView("send")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[#F2F2F7] px-2 py-3 active:bg-[#E5E5EA]"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#0B63B2] text-white">
                  <Plus className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-[#1C1C1E]">
                  Cash In
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("pass")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[#F2F2F7] px-2 py-3 active:bg-[#E5E5EA]"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#0B63B2] text-white">
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-[#1C1C1E]">
                  Receive
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("send")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[#F2F2F7] px-2 py-3 active:bg-[#E5E5EA]"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#0B63B2] text-white">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-[#1C1C1E]">
                  Send Money
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("send")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[#F2F2F7] px-2 py-3 active:bg-[#E5E5EA]"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#073866] text-white">
                  <Smartphone className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-[#1C1C1E]">
                  Buy Load
                </span>
              </button>

              <button
                type="button"
                onClick={() => setView("send")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] bg-[#F2F2F7] px-2 py-3 active:bg-[#E5E5EA]"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#073866] text-white">
                  <Receipt className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-[#1C1C1E]">
                  Pay Bills
                </span>
              </button>

              {/* Lhui Pawn Featured (Figma 1:53) */}
              <button
                type="button"
                onClick={() => setView("truecost")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-[16px] border-[1.5px] border-[#0B63B2] bg-[#EDF5FC] px-2 py-3 active:opacity-85"
              >
                <span className="flex h-[26px] w-[26px] items-center justify-center rounded-[8px] bg-[#F5B700] text-[#073866]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-bold text-[#073866]">
                  Lhui Pawn
                </span>
              </button>
            </div>
          </section>

          {/* Active Pawn Tracker Card (Figma 1:56) */}
          <button
            type="button"
            onClick={() => setView("truecost")}
            className="flex w-full items-center justify-between rounded-[20px] bg-white px-[18px] py-4 text-left active:bg-[#FAFAFC]"
          >
            <div className="space-y-[3px]">
              <p className="text-[11px] font-bold tracking-[0.4px] text-[#0B63B2]">
                ACTIVE PAWN • QUEUE {ticket.queueNumber}
              </p>
              <p className="text-[15px] font-semibold text-[#1C1C1E]">
                {ticket.itemName}
              </p>
              <p className="text-[12px] text-[#636366] tabular-nums">
                {formatPeso(progress.remainingAmount)} left • {ticket.daysLeft} days
                to redeem ({ticket.renewals} renewals)
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-[#C7C7CC]" />
          </button>

          {/* Subtle Demo Reset Row */}
          <div className="flex items-center justify-between px-1 text-[11px] text-[#8E8E93]">
            <span>Demo: Marites Santos</span>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 font-medium text-[#636366] hover:text-[#1C1C1E]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Floating iOS Pill Tab Bar (Figma 1:63) */}
        <nav
          aria-label="Primary Navigation"
          className="mt-6 flex items-center justify-between rounded-full border border-[#E5E5EA] bg-white px-5 py-3 text-[12px]"
        >
          <button
            type="button"
            onClick={() => setView("home")}
            className="font-bold text-[#0B63B2]"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => setView("truecost")}
            className="font-medium text-[#8E8E93] hover:text-[#1C1C1E]"
          >
            Lhui Pawn
          </button>
          <Link
            href={`/card/${ticket.cardId}?p=${points24k}&q=${ticket.queueNumber}`}
            className="font-medium text-[#8E8E93] hover:text-[#1C1C1E]"
          >
            24K NFC
          </Link>
          <Link
            href="/branch"
            className="font-medium text-[#8E8E93] hover:text-[#1C1C1E]"
          >
            Branch
          </Link>
        </nav>
      </main>
    );
  }

  /* =========================================================================
     SCREEN 02 — Send Money & Pawn Pay (Apple HIG)
     ========================================================================= */
  if (view === "send") {
    return (
      <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-12 pt-5">
        <header className="mb-3 flex items-center justify-between text-[#0B63B2]">
          <button
            type="button"
            onClick={() => setView("home")}
            className="inline-flex items-center gap-0.5 text-[15px] font-medium active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Home</span>
          </button>
          <span className="text-[13px] font-medium">Fees &amp; Limits</span>
        </header>

        <div className="mb-4">
          <h1 className="text-[28px] font-bold tracking-[-0.7px] text-[#1C1C1E]">
            Send Money
          </h1>
          <p className="mt-0.5 text-[14px] text-[#636366]">
            Where do you want to send or apply funds?
          </p>
        </div>

        <div className="space-y-4">
          <p className="text-[11px] font-semibold tracking-[0.5px] text-[#8E8E93]">
            ECEBUANA ACCOUNTS
          </p>

          <section className="rounded-[22px] bg-white px-[18px] py-1">
            <ul className="divide-y divide-[#E5E5EA]">
              <li className="flex items-center gap-3 py-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF5FC] text-[#0B63B2]">
                  <Wallet className="h-4 w-4" />
                </span>
                <div className="flex-1">
                  <p className="text-[15px] font-semibold text-[#1C1C1E]">
                    Other eCebuana Wallet
                  </p>
                  <p className="text-[12px] text-[#636366]">
                    Instant transfer • Zero fee
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-[#C7C7CC]" />
              </li>

              <li>
                <button
                  type="button"
                  onClick={handleToggleMicroSavings}
                  className="flex w-full items-center gap-3 py-3.5 text-left active:opacity-75"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF5FC] text-[#0B63B2]">
                    <PiggyBank className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <p className="text-[15px] font-semibold text-[#1C1C1E]">
                      eCebuana Micro Savings
                    </p>
                    <p className="text-[12px] text-[#636366]">
                      {ticket.microSavingsEnrolled
                        ? "Enrolled (+₱50 queued • Demo)"
                        : "Start at ₱50 • #LahatKasama savings"}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#C7C7CC]" />
                </button>
              </li>

              <li className="flex items-center gap-3 py-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#EDF5FC] text-[#0B63B2]">
                  <Building2 className="h-4 w-4" />
                </span>
                <div className="flex-1">
                  <p className="text-[15px] font-semibold text-[#1C1C1E]">
                    Cash Pickup (3,500+ Branches)
                  </p>
                  <p className="text-[12px] text-[#636366]">
                    Claimable nationwide via Cebuana Lhuillier
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-[#C7C7CC]" />
              </li>
            </ul>
          </section>

          <p className="text-[11px] font-semibold tracking-[0.5px] text-[#8E8E93]">
            LHUI PAWN REDEMPTION BRIDGE (NEW)
          </p>

          {/* Pawn Partial Pay Card (Figma 1:103) */}
          <button
            type="button"
            onClick={() => handlePartialIponDeposit("eCebuana Wallet")}
            className="ecebuana-bridge-card w-full rounded-[22px] px-5 py-[18px] text-left text-white transition active:scale-[0.99]"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold tracking-[0.5px] text-[#F5B700]">
                PARTIAL IPON DEPOSIT (DEMO)
              </span>
              <span className="font-semibold text-[#C5E1FA]">
                Earn +50 24K pts
              </span>
            </div>
            <p className="mt-2 text-[17px] font-bold tracking-[-0.3px] text-white tabular-nums">
              Maghulog ng +{formatPeso(activePlan.dailyAmount)} sa Tubos Plan
            </p>
            <p className="mt-1.5 text-[12px] leading-[17px] text-[#C5E1FA] tabular-nums">
              Apply directly toward your {ticket.itemName} redemption balance (
              {formatPeso(progress.remainingAmount)} left) via eCebuana Wallet,
              GCash, or Maya.
            </p>
          </button>

          {depositToast && (
            <div className="flex items-center gap-2 rounded-[16px] bg-[#E8F5E9] px-4 py-3 text-[12px] font-semibold text-[#1D8A4E]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{depositToast}</span>
            </div>
          )}

          {/* Other Banks Row (Figma 1:109) */}
          <section className="flex items-center justify-between rounded-[18px] bg-white px-[18px] py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#F2F2F7] text-[#636366]">
                <Landmark className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[#1C1C1E]">
                  Send to Other Banks (InstaPay)
                </p>
                <p className="text-[12px] text-[#8E8E93]">
                  BDO, BPI, GCash, Maya, and 50+ banks
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-[#C7C7CC]" />
          </section>
        </div>
      </main>
    );
  }

  /* =========================================================================
     SCREEN 05 — Lhui True Cost (Airy Apple HIG)
     ========================================================================= */
  if (view === "truecost") {
    const trapMax = Math.max(1, costs.renewalTrapSteps[2]?.cumulativeFees ?? 3345);
    return (
      <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-12 pt-5">
        {/* Nav Bar (Figma 1:222) */}
        <header className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView("home")}
            className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Home</span>
          </button>
          <h1 className="text-[16px] font-semibold text-[#1C1C1E]">
            True Cost
          </h1>
          <button
            type="button"
            onClick={() =>
              speakSummary(
                `Tubusin ngayon ay ${costs.redeemToday} pesos, kasama na ang ${costs.pointsDiscount} pesos 24K discount. Nagbayad ka na ng ${costs.paidSoFarOnRenewals} pesos sa renewal pero utang mo pa rin ang ${costs.principal} pesos.`
              )
            }
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Listen</span>
          </button>
        </header>

        <div className="space-y-5">
          {/* Lang Segmented Control (Figma 1:227) */}
          <div
            role="tablist"
            aria-label="Language"
            className="grid grid-cols-3 gap-[2px] rounded-[10px] bg-[#E5E5EA] p-[3px] text-[12px]"
          >
            {(
              [
                { id: "tl", label: "Taglish" },
                { id: "ceb", label: "Bisaya" },
                { id: "en", label: "English" },
              ] as const
            ).map((lang) => (
              <button
                key={lang.id}
                type="button"
                role="tab"
                aria-selected={locale === lang.id}
                onClick={() => setLocale(lang.id)}
                className={`rounded-[8px] py-[7px] transition ${
                  locale === lang.id
                    ? "bg-white font-semibold text-[#1C1C1E] shadow-xs"
                    : "font-medium text-[#636366]"
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          {/* Hero Redeem Card (Figma 1:234) */}
          <section className="rounded-[24px] bg-white px-[22px] pb-5 pt-[22px]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold text-[#8E8E93]">
                {locale === "ceb"
                  ? "LUKATON KARON (NET)"
                  : locale === "en"
                    ? "REDEEM TODAY (NET)"
                    : "TUBUSIN NGAYON (NET)"}
              </p>
              <span className="rounded-full bg-[#EDF5FC] px-2.5 py-1 text-[11px] font-semibold text-[#0B63B2] tabular-nums">
                Est. Value ₱7.2k–₱8.5k
              </span>
            </div>

            <p className="mt-3 text-[38px] font-bold leading-none tracking-[-1px] text-[#1C1C1E] tabular-nums">
              {formatPeso(costs.redeemToday)}
            </p>

            <p className="mt-3 text-[13px] leading-[18px] text-[#636366] tabular-nums">
              {formatPeso(costs.principal)} principal +{" "}
              {formatPeso(costs.monthlyInterest * 2)} interest +{" "}
              {formatPeso(costs.mailingFee)} mail{" "}
              {apply24kDiscount
                ? `− ${formatPeso(costs.pointsDiscount)} (24K Points)`
                : ""}
            </p>

            {/* Renew Comparison Pill (Figma 1:241) */}
            <div className="mt-4 flex items-center justify-between rounded-[14px] bg-[#FFF1F0] px-3.5 py-3 text-[#D70015]">
              <span className="text-[13px] font-semibold">
                {locale === "ceb"
                  ? "I-renew Karon (Utang: ₱5k gihapon)"
                  : locale === "en"
                    ? "Renew Today (Principal still ₱5k)"
                    : "I-renew Ngayon (Utang: ₱5k pa rin)"}
              </span>
              <span className="text-[15px] font-bold tabular-nums">
                {formatPeso(costs.renewToday)}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#8E8E93] tabular-nums">
              <span>
                Last Day {ticket.dueDateLabel}: {formatPeso(costs.redeemLastDay)}
              </span>
              <button
                type="button"
                onClick={() => setApply24kDiscount((p) => !p)}
                className="font-semibold text-[#0B63B2]"
              >
                {apply24kDiscount ? "24K Applied" : "Apply 24K"}
              </button>
            </div>
          </section>

          {/* Renewal Trap Card (Figma 1:244) */}
          <section className="rounded-[24px] bg-white p-[22px]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-[0.5px] text-[#8E8E93]">
                RENEWAL TRAP METER
              </p>
              <span className="text-[12px] font-semibold text-[#D70015] tabular-nums">
                {ticket.renewals} Renewals Paid
              </span>
            </div>

            <p className="mt-3 text-[17px] font-bold leading-[24px] tracking-[-0.3px] text-[#1C1C1E]">
              {interpolate(t.renewalTrapCaption, {
                paid: formatPeso(costs.paidSoFarOnRenewals),
                principal: formatPeso(costs.principal),
              })}
            </p>

            {/* 3 Horizontal Bars (Figma 1:249) */}
            <div className="mt-4 space-y-3">
              {costs.renewalTrapSteps.map((step) => {
                const isNow = step.renewalCount === ticket.renewals;
                const widthPct = Math.round((step.cumulativeFees / trapMax) * 94);
                const fillColor =
                  step.renewalCount === 1
                    ? "bg-[#FF9500]"
                    : step.renewalCount === 2
                      ? "bg-[#FF3B30]"
                      : "bg-[#B42318]";
                const label =
                  step.renewalCount === 1
                    ? "1st Renew"
                    : step.renewalCount === 2
                      ? "2nd (Now)"
                      : "3rd Renew";
                return (
                  <div
                    key={step.renewalCount}
                    className="flex items-center gap-2.5"
                  >
                    <span
                      className={`w-[66px] shrink-0 text-[12px] ${
                        isNow
                          ? "font-semibold text-[#1C1C1E]"
                          : "text-[#636366]"
                      }`}
                    >
                      {label}
                    </span>
                    <div className="h-[10px] flex-1 overflow-hidden rounded-full bg-[#F2F2F7]">
                      <div
                        className={`h-full rounded-full ${fillColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span
                      className={`w-[50px] shrink-0 text-right text-[12px] tabular-nums ${
                        isNow
                          ? "font-bold text-[#D70015]"
                          : "font-semibold text-[#1C1C1E]"
                      }`}
                    >
                      {formatPeso(step.cumulativeFees)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Primary CTA (Figma 1:265) */}
          <button
            type="button"
            onClick={() => setView("plan")}
            className="w-full rounded-[16px] bg-[#0B63B2] px-5 py-4 text-[15px] font-semibold text-white transition active:scale-[0.99] active:opacity-90"
          >
            {locale === "ceb"
              ? "Pagpili og Ipon Plan"
              : locale === "en"
                ? "Choose an Ipon Plan"
                : "Pumili ng Ipon Plan"}
          </button>

          <p className="text-center text-[11px] text-[#8E8E93]">
            Estimate only — pawn ticket ang opisyal na basehan. PD 114 &amp; BSP.
          </p>
        </div>
      </main>
    );
  }

  /* =========================================================================
     SCREEN 06 — Income Plans & Debt Guard (Airy Apple HIG)
     ========================================================================= */
  if (view === "plan") {
    const planLabel =
      ticket.selectedPlan === "light"
        ? "Light"
        : ticket.selectedPlan === "balanced"
          ? "Balanced"
          : "Fast";

    return (
      <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-12 pt-5">
        {/* Nav Bar (Figma 1:275) */}
        <header className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setView("truecost")}
            className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>True Cost</span>
          </button>
          <h1 className="text-[16px] font-semibold text-[#1C1C1E]">
            Ipon Plan
          </h1>
          <button
            type="button"
            onClick={() =>
              speakSummary(
                `Base sa kita mo na ${ticket.dailyIncome} pesos kada araw, mas ligtas ang Balanced Plan na 260 pesos per day kaysa Fast Plan.`
              )
            }
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0B63B2] active:opacity-60"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Listen</span>
          </button>
        </header>

        <div className="space-y-[18px]">
          {/* Debt-Trap Guard Banner (Figma 1:280) */}
          <section className="rounded-[20px] bg-[#FFF1F0] px-[18px] py-4">
            <div className="flex items-center justify-between text-[#D70015]">
              <span className="text-[12px] font-bold">DEBT-TRAP GUARD</span>
              <span className="text-[11px] font-medium tabular-nums">
                &gt;50% income + {ticket.renewals} renewals
              </span>
            </div>
            <p className="mt-1.5 text-[13px] leading-[19px] text-[#1C1C1E]">
              {locale === "ceb"
                ? "Bug-at ra kaayo ang Fast Plan (56% sa imong adlaw-adlaw nga kita). Mas luwas ang Balanced Plan aron dili makuwangan sa puhunan."
                : locale === "en"
                  ? "The Fast Plan is too heavy (56% of your daily income). The Balanced Plan is safer so your daily working capital stays protected."
                  : "Masyadong mabigat ang Fast Plan (56% ng daily kita mo). Mas ligtas ang Balanced Plan para hindi kapusin sa puhunan."}
            </p>

            {risk.requiresIncomeAck && (
              <div className="mt-3">
                {!incomeAck ? (
                  <button
                    type="button"
                    onClick={() => setIncomeAck(true)}
                    className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#D70015] px-3.5 py-2 text-[12px] font-semibold text-white active:opacity-85"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.acknowledgeButton}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1D8A4E]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t.acknowledgedBadge}</span>
                  </span>
                )}
              </div>
            )}
          </section>

          <p className="text-[11px] font-semibold tracking-[0.5px] text-[#8E8E93] tabular-nums">
            BASE SA KITA MO: {formatPeso(ticket.dailyIncome)} / DAY • TARGET{" "}
            {formatPeso(costs.redeemToday)}
          </p>

          {/* 3 Stacked Airy Plan Cards (Figma 1:286, 1:291, 1:296) */}
          <div className="space-y-3.5">
            {plans.map((plan) => {
              const selected = plan.id === ticket.selectedPlan;
              const isFast = plan.id === "fast";
              const isLight = plan.id === "light";

              const title = isLight
                ? `Light — ${formatPeso(plan.dailyAmount)} / day`
                : isFast
                  ? `Fast — ${formatPeso(plan.dailyAmount)} / day`
                  : `Balanced — ${formatPeso(plan.dailyAmount)} / day`;

              const statusText = selected
                ? `Selected • ${plan.incomePct}%`
                : isLight
                  ? `${plan.incomePct}% • Safe`
                  : isFast
                    ? `${plan.incomePct}% • High Risk`
                    : `${plan.incomePct}% • Recommended`;

              const description = isLight
                ? "Magaan sa bulsa, pero 30 araw (kailangan ng top-up bago Dec 20)."
                : isFast
                  ? "Lampas sa 50% ng daily kita — risky sa puhunan."
                  : `Tabi ng ${formatPeso(plan.dailyAmount)}/araw + ${formatPeso(
                      progress.savedAmount
                    )} ipon = Tubos sa Dec 17 bago ang deadline.`;

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`w-full rounded-[20px] bg-white text-left transition ${
                    selected
                      ? isFast
                        ? "border-2 border-[#D70015] px-[22px] py-5"
                        : "border-2 border-[#0B63B2] px-[22px] py-5"
                      : "px-5 py-[18px]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[16px] tabular-nums ${
                        selected
                          ? isFast
                            ? "font-bold text-[#D70015]"
                            : "font-bold text-[#0B63B2]"
                          : isFast
                            ? "font-medium text-[#8E8E93]"
                            : "font-semibold text-[#1C1C1E]"
                      }`}
                    >
                      {title}
                    </span>
                    <span
                      className={`text-[12px] font-semibold tabular-nums ${
                        selected && !isFast
                          ? "text-[#0B63B2]"
                          : isLight
                            ? "text-[#1D8A4E]"
                            : isFast
                              ? "text-[#D70015]"
                              : "text-[#0B63B2]"
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 text-[13px] leading-[18px] ${
                      isFast && !selected ? "text-[#8E8E93]" : "text-[#636366]"
                    }`}
                  >
                    {description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Quick Simulated Deposit Strip (Demo) */}
          <div className="rounded-[18px] bg-white px-4 py-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#1C1C1E]">
                Partial Ipon ({progress.fundedPct}% •{" "}
                <span className="tabular-nums">
                  {formatPeso(progress.savedAmount)} /{" "}
                  {formatPeso(progress.targetAmount)}
                </span>
                )
              </span>
              <span className="text-[11px] text-[#8E8E93]">Demo</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F2F2F7]">
              <div
                className="h-full rounded-full bg-[#0B63B2] transition-all"
                style={{ width: `${progress.fundedPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center gap-1.5">
              {(["GCash", "Maya", "eCebuana Wallet"] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  disabled={risk.requiresIncomeAck && !incomeAck}
                  onClick={() => handlePartialIponDeposit(ch)}
                  className="rounded-full bg-[#EDF5FC] px-3 py-1 text-[11px] font-semibold text-[#0B63B2] active:opacity-75 disabled:opacity-40"
                >
                  +{formatPeso(activePlan.dailyAmount)} {ch === "eCebuana Wallet" ? "eCebuana" : ch}
                </button>
              ))}
            </div>
            {depositToast && (
              <p className="mt-2 text-[11px] font-medium text-[#1D8A4E]">
                {depositToast}
              </p>
            )}
          </div>

          {/* Primary CTA (Figma 1:301) */}
          <button
            type="button"
            disabled={risk.requiresIncomeAck && !incomeAck}
            onClick={() => setView("pass")}
            className="w-full rounded-[16px] bg-[#0B63B2] px-5 py-4 text-[15px] font-semibold text-white transition active:scale-[0.99] disabled:bg-[#8E8E93]/40"
          >
            Confirm {planLabel} Plan
          </button>
        </div>
      </main>
    );
  }

  /* =========================================================================
     SCREEN 07 — Branch Pass, Bisaya SMS & Micro Savings (Apple HIG)
     ========================================================================= */
  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-5 pb-12 pt-5">
      {/* Nav Bar (Figma 1:310) */}
      <header className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView("plan")}
          className="inline-flex items-center gap-0.5 text-[15px] font-medium text-[#0B63B2] active:opacity-60"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Plan</span>
        </button>
        <h1 className="text-[16px] font-semibold text-[#1C1C1E]">
          Branch Pass
        </h1>
        <span className="text-[13px] font-semibold text-[#1D8A4E]">Ready</span>
      </header>

      <div className="space-y-[18px]">
        {/* Handoff Pass Card (Figma 1:315) */}
        <section className="flex flex-col items-center rounded-[24px] bg-white px-[22px] pb-5 pt-[22px]">
          <div className="flex w-full items-center justify-between">
            <span className="text-[12px] font-bold tracking-[0.5px] text-[#073866]">
              ECEBUANA HANDOFF PASS
            </span>
            <span className="rounded-full bg-[#E8F5E9] px-2.5 py-1 text-[11px] font-semibold text-[#1D8A4E] tabular-nums">
              Queue {ticket.queueNumber}
            </span>
          </div>

          <div className="mt-4 flex h-[120px] w-[120px] items-center justify-center rounded-[16px] bg-[#F2F2F7] p-2.5">
            <QRCodeSVG
              value={`https://ecebuana-lhui.vercel.app/branch?code=${ticket.passCode}`}
              size={98}
              bgColor="#F2F2F7"
              fgColor="#1C1C1E"
            />
          </div>

          <p className="mt-3.5 font-mono text-[26px] font-bold tracking-[2.5px] text-[#1C1C1E] tabular-nums">
            {ticket.passCode}
          </p>

          <p className="mt-1.5 text-center text-[12px] text-[#636366] tabular-nums">
            {ticket.branchName} • Today, {ticket.slotTime} (Est. 3 min wait)
          </p>

          <Link
            href={`/branch?code=${ticket.passCode}`}
            className="mt-3.5 inline-flex items-center gap-1 rounded-full bg-[#EDF5FC] px-3.5 py-1.5 text-[12px] font-semibold text-[#0B63B2]"
          >
            <span>Open Teller Console ({ticket.passCode})</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </section>

        {/* Bisaya / Taglish SMS Reminder Card (Figma 1:333) */}
        <section className="rounded-[20px] bg-white px-[18px] py-4">
          <div className="flex items-center justify-between text-[11px] text-[#8E8E93]">
            <span className="font-semibold tracking-[0.4px]">
              SMS REMINDER PREVIEW ({locale === "ceb" ? "BISAYA" : locale === "en" ? "ENGLISH" : "TAGLISH"})
            </span>
            <span>Simulated</span>
          </div>

          <p className="mt-2 text-[13px] leading-[19px] text-[#1C1C1E]">
            &ldquo;{smsText}&rdquo;
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E5EA] pt-2.5">
            <div className="flex gap-1.5">
              {(
                [
                  { id: "ceb", label: "Bisaya" },
                  { id: "tl", label: "Taglish" },
                  { id: "en", label: "English" },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setLocale(lang.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    locale === lang.id
                      ? "bg-[#0B63B2] text-white"
                      : "bg-[#F2F2F7] text-[#636366]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <div className="flex gap-1 text-[10px] font-semibold">
              {(["3d", "1d", "due"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSmsTab(tab)}
                  className={`rounded-md px-1.5 py-0.5 uppercase ${
                    smsTab === tab
                      ? "bg-[#EDF5FC] text-[#0B63B2]"
                      : "text-[#8E8E93]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Tubos-to-Ipon Micro Savings Card (Figma 1:338) */}
        <button
          type="button"
          onClick={handleToggleMicroSavings}
          className="ecebuana-hero-card w-full rounded-[22px] px-5 py-[18px] text-left text-white transition active:scale-[0.99]"
        >
          <p className="text-[11px] font-bold tracking-[0.5px] text-[#F5B700]">
            TUBOS-TO-IPON • #LAHATKASAMA
          </p>
          <p className="mt-1.5 text-[16px] font-semibold text-white">
            {ticket.microSavingsEnrolled
              ? "Queued: eCebuana Micro Savings (Demo)"
              : "Graduate to eCebuana Micro Savings"}
          </p>
          <p className="mt-1.5 text-[12px] leading-[18px] text-[#C5E1FA]">
            Start at ₱50 with 1 valid ID, zero maintaining balance — para may
            emergency fund ka na pagkatapos matubos.
          </p>
        </button>

        {/* Expandable Authorized Representative Checklist */}
        <section className="rounded-[20px] bg-white px-[18px] py-3.5">
          <button
            type="button"
            onClick={() => setShowRepChecklist((p) => !p)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#1C1C1E]">
              <ShieldCheck className="h-4 w-4 text-[#0B63B2]" />
              <span>Authorized Representative Checklist</span>
            </span>
            <ChevronRight
              className={`h-4 w-4 text-[#C7C7CC] transition-transform ${
                showRepChecklist ? "rotate-90" : ""
              }`}
            />
          </button>

          {showRepChecklist && (
            <ul className="mt-3 divide-y divide-[#E5E5EA] border-t border-[#E5E5EA] pt-1">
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
                    className="flex w-full items-center gap-2.5 py-2.5 text-left text-[12px] text-[#1C1C1E]"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        repChecked[idx]
                          ? "border-[#1D8A4E] bg-[#1D8A4E] text-white"
                          : "border-[#8E8E93]"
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

        <p className="text-center text-[11px] text-[#8E8E93]">
          {t.disclaimer}
        </p>
      </div>
    </main>
  );
}
