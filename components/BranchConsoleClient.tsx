"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BarChart3,
  BellRing,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  ListChecks,
  Lock,
  MessageSquare,
  Nfc,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingDown,
  UserCheck,
  Users,
} from "lucide-react";
import {
  BRANCH_INCOMING_QUEUE,
  BRANCH_INVENTORY_TREND_MOCK,
  INITIAL_CARD_STATE,
  MARITES_TICKET,
  type CardState,
  type PawnTicketDemo,
} from "@/lib/demoData";
import {
  calculatePawnCosts,
  calculatePointsDiscount,
  formatPeso,
  formatPesoExact,
} from "@/lib/cost";
import { buildIponPlans, calculateFundingProgress } from "@/lib/plan";
import { evaluateDebtTrapRisk } from "@/lib/risk";
import { runLhuiLocalFallback } from "@/lib/lhuiFallback";
import { apiUrl } from "@/lib/basePath";
import { usePreferences } from "@/lib/preferences";
import { getBranchById } from "@/lib/branches";
import { TurnstileGate } from "@/components/TurnstileGate";

type ConsoleTab = "desk" | "queue" | "impact" | "assist";

export function BranchConsoleClient() {
  const searchParams = useSearchParams();
  const initialCode = (
    searchParams.get("code") || MARITES_TICKET.passCode
  ).toUpperCase();

  const { lang: locale, selectedBranchId } = usePreferences();
  const activeBranch = useMemo(
    () => getBranchById(selectedBranchId),
    [selectedBranchId]
  );

  const [staffAuthed, setStaffAuthed] = useState(false);
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [staffPinInput, setStaffPinInput] = useState("");
  const [staffLoginErr, setStaffLoginErr] = useState<string | null>(null);
  const [staffLoggingIn, setStaffLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<ConsoleTab>("desk");
  const [lookupInput, setLookupInput] = useState(initialCode);
  const [pass, setPass] = useState<PawnTicketDemo>(MARITES_TICKET);
  const [card, setCard] = useState<CardState>(INITIAL_CARD_STATE);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<
    "points" | "queue" | "reset" | null
  >(null);

  const [talkingPoints, setTalkingPoints] = useState<string[]>([]);
  const [talkingSource, setTalkingSource] = useState<
    "gemini" | "local-fallback"
  >("local-fallback");

  // P1 Lhui Teller Assist Q&A
  const [staffQuestion, setStaffQuestion] = useState(
    "Bakit ganito kalaki ang babayaran niya?"
  );
  const [assistAnswer, setAssistAnswer] = useState<string>("");
  const [assistSource, setAssistSource] = useState<"gemini" | "local-fallback">(
    "local-fallback"
  );
  const [assistLoading, setAssistLoading] = useState(false);

  const loadPass = useCallback(async (codeToLoad: string) => {
    const clean = codeToLoad.trim().toUpperCase();
    if (!clean) return;
    setLookupError(null);
    try {
      const res = await fetch(
        apiUrl(`/api/pass/${encodeURIComponent(clean)}`),
        { cache: "no-store" }
      );
      if (!res.ok) {
        setLookupError(`Pass code "${clean}" not found. Try LHUI-7K4M.`);
        return;
      }
      const json = (await res.json()) as {
        pass: PawnTicketDemo;
        card: CardState;
      };
      setPass(json.pass);
      setCard(json.card);
    } catch {
      setLookupError("Unable to reach server; showing cached Marites demo.");
    }
  }, []);

  useEffect(() => {
    fetch(apiUrl("/api/staff/login"), { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (json: { authenticated?: boolean; turnstileVerified?: boolean } | null) => {
          if (json?.authenticated) setStaffAuthed(true);
          if (json?.turnstileVerified) setTurnstileReady(true);
        }
      )
      .catch(() => {
        // Offline / static export mode
      });
  }, []);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffLoginErr(null);
    setStaffLoggingIn(true);
    try {
      const res = await fetch(apiUrl("/api/staff/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: staffPinInput.trim() }),
      });
      if (res.ok) {
        setStaffAuthed(true);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      setStaffLoginErr(json.error || "Hindi ma-verify ang Staff PIN.");
    } catch {
      if (staffPinInput.trim() === "2424") {
        setStaffAuthed(true);
      } else {
        setStaffLoginErr("Maling Staff PIN. Demo PIN: 2424");
      }
    } finally {
      setStaffLoggingIn(false);
    }
  };

  useEffect(() => {
    loadPass(initialCode);
  }, [initialCode, loadPass]);

  // Pure TypeScript calculations
  const costs = useMemo(
    () =>
      calculatePawnCosts({
        principal: pass.principal,
        monthlyRate: pass.monthlyRate,
        renewals: pass.renewals,
        daysLeft: pass.daysLeft,
        points24k: card.points,
        applyPointsDiscount: true,
      }),
    [pass, card.points]
  );

  const progress = useMemo(
    () => calculateFundingProgress(pass.savedAmount, costs.redeemToday),
    [pass.savedAmount, costs.redeemToday]
  );

  const plans = useMemo(
    () =>
      buildIponPlans({
        targetRedeemAmount: costs.redeemToday,
        savedAmount: pass.savedAmount,
        dailyIncome: pass.dailyIncome,
        daysLeft: pass.daysLeft,
      }),
    [costs.redeemToday, pass.savedAmount, pass.dailyIncome, pass.daysLeft]
  );

  const activePlan =
    plans.find((p) => p.id === pass.selectedPlan) ?? plans[1];

  const risk = useMemo(
    () =>
      evaluateDebtTrapRisk({
        renewals: pass.renewals,
        planDailyAmount: activePlan.dailyAmount,
        dailyIncome: pass.dailyIncome,
        daysLeft: pass.daysLeft,
        fundedPct: progress.fundedPct,
        redeemCost: costs.redeemToday,
        aiValueHigh: pass.aiValueHigh,
        workCritical: pass.workCritical,
      }),
    [pass, activePlan.dailyAmount, progress.fundedPct, costs.redeemToday]
  );

  // Load 3 Recommended Teller Talking Points
  useEffect(() => {
    const ctx = {
      locale,
      itemName: pass.itemName,
      principal: pass.principal,
      monthlyRate: pass.monthlyRate,
      renewals: pass.renewals,
      daysLeft: pass.daysLeft,
      points24k: card.points,
      savedAmount: pass.savedAmount,
      workCritical: pass.workCritical,
      aiValueLow: pass.aiValueLow,
      aiValueHigh: pass.aiValueHigh,
    };

    const local = runLhuiLocalFallback("talking_points", ctx);
    setTalkingPoints(local.talkingPoints ?? []);

    let cancelled = false;
    fetch(apiUrl("/api/lhui"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "talking_points",
        lang: locale,
        context: ctx,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            source?: "gemini" | "local-fallback";
            data?: { talkingPoints?: string[] };
          } | null
        ) => {
          if (cancelled || !json?.data?.talkingPoints) return;
          setTalkingPoints(json.data.talkingPoints);
          setTalkingSource(json.source ?? "local-fallback");
        }
      )
      .catch(() => {
        // Local fallback already active
      });

    return () => {
      cancelled = true;
    };
  }, [locale, pass, card.points]);

  const persistCardLocal = (updated: CardState) => {
    setCard(updated);
    try {
      localStorage.setItem(
        `lhui_nfc_card_${updated.cardId}`,
        JSON.stringify(updated)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleAwardPoints = async () => {
    setBusyAction("points");
    try {
      const res = await fetch(
        apiUrl(`/api/card/${encodeURIComponent(card.cardId)}`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "award_points",
            pointsDelta: 50,
            note: "Teller Awarded Good-Payer Bonus (+50 pts • Demo)",
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { card: CardState };
        persistCardLocal(json.card);
        setStatusBanner(
          `Synced +50 Good-Payer Points to ${json.card.cardId} (Now ${json.card.points} pts = ${formatPesoExact(calculatePointsDiscount(json.card.points))} off).`
        );
        return;
      }
      throw new Error("Static mode");
    } catch {
      const updated: CardState = {
        ...card,
        points: card.points + 50,
        lastSyncedAt: new Date().toISOString(),
        recentActivity: [
          {
            id: `act-${Date.now()}`,
            title: "Teller Awarded Good-Payer Bonus (+50 pts • Demo)",
            date: "Today",
            pointsDelta: 50,
            type: "earn",
          },
          ...card.recentActivity.slice(0, 5),
        ],
      };
      persistCardLocal(updated);
      setStatusBanner(
        `Awarded +50 Good-Payer Points to ${updated.cardId} (Now ${updated.points} pts = ${formatPesoExact(calculatePointsDiscount(updated.points))} off).`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCallQueue = async () => {
    setBusyAction("queue");
    try {
      const res = await fetch(
        apiUrl(`/api/card/${encodeURIComponent(card.cardId)}`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "call_queue",
            counterLabel: "Counter 2",
          }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { card: CardState };
        persistCardLocal(json.card);
        setStatusBanner(
          `Called Queue #${json.card.queueNumber} — Now Serving at Counter 2.`
        );
        return;
      }
      throw new Error("Static mode");
    } catch {
      const updated: CardState = {
        ...card,
        queueStatus: "serving",
        counterLabel: "Counter 2",
        estimatedWaitMins: 0,
        lastSyncedAt: new Date().toISOString(),
      };
      persistCardLocal(updated);
      setStatusBanner(
        `Called Queue #${updated.queueNumber} — Now Serving at Counter 2.`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetCard = async () => {
    setBusyAction("reset");
    try {
      const res = await fetch(
        apiUrl(`/api/card/${encodeURIComponent(card.cardId)}`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset" }),
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { card: CardState };
        persistCardLocal(json.card);
        setStatusBanner(
          "Card 24K-8841 reset to 420 pts and Queue Q-014 (waiting)."
        );
        return;
      }
      throw new Error("Static mode");
    } catch {
      const resetCard: CardState = {
        ...INITIAL_CARD_STATE,
        cardId: card.cardId,
        lastSyncedAt: new Date().toISOString(),
      };
      persistCardLocal(resetCard);
      setStatusBanner(
        "Card 24K-8841 reset to 420 pts and Queue Q-014 (waiting)."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleAskTellerAssist = async (questionOverride?: string) => {
    const q = (questionOverride ?? staffQuestion).trim();
    if (!q) return;
    if (questionOverride) setStaffQuestion(questionOverride);
    setAssistLoading(true);
    try {
      const ctx = {
        locale,
        itemName: pass.itemName,
        principal: pass.principal,
        monthlyRate: pass.monthlyRate,
        renewals: pass.renewals,
        daysLeft: pass.daysLeft,
        points24k: card.points,
        savedAmount: pass.savedAmount,
        workCritical: pass.workCritical,
        aiValueLow: pass.aiValueLow,
        aiValueHigh: pass.aiValueHigh,
        question: q,
      };
      const res = await fetch(apiUrl("/api/lhui"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "teller_assist",
          lang: locale,
          context: ctx,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          source?: "gemini" | "local-fallback";
          data?: { answer?: string };
        };
        setAssistAnswer(json.data?.answer ?? "");
        setAssistSource(json.source ?? "local-fallback");
      } else {
        const local = runLhuiLocalFallback("teller_assist", ctx);
        setAssistAnswer(local.answer ?? "");
        setAssistSource("local-fallback");
      }
    } catch {
      const local = runLhuiLocalFallback("teller_assist", {
        locale,
        itemName: pass.itemName,
        principal: pass.principal,
        monthlyRate: pass.monthlyRate,
        renewals: pass.renewals,
        daysLeft: pass.daysLeft,
        points24k: card.points,
        savedAmount: pass.savedAmount,
        workCritical: pass.workCritical,
        aiValueLow: pass.aiValueLow,
        aiValueHigh: pass.aiValueHigh,
        question: q,
      });
      setAssistAnswer(local.answer ?? "");
      setAssistSource("local-fallback");
    } finally {
      setAssistLoading(false);
    }
  };

  const discountPeso = calculatePointsDiscount(card.points);

  if (!staffAuthed) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center bg-[#F2F2F7] px-5 py-10">
        <div className="ios-card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#003876] text-white">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-[#1C1C1E]">
                  Staff Console Login
                </h1>
                <p className="text-xs text-[#636366]">{activeBranch.name}</p>
              </div>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              Demo
            </span>
          </div>

          <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Demo mode only. Walang totoong customer data. Demo Staff PIN:{" "}
            <strong className="font-mono text-slate-900">2424</strong>
          </p>

          <div className="mt-4">
            <TurnstileGate
              label="Human verification bago mag-login"
              onVerified={() => setTurnstileReady(true)}
            />
          </div>

          <form onSubmit={handleStaffLogin} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="staff-pin"
                className="block text-xs font-semibold text-slate-700"
              >
                Staff PIN
              </label>
              <input
                id="staff-pin"
                type="password"
                inputMode="numeric"
                value={staffPinInput}
                onChange={(e) => setStaffPinInput(e.target.value)}
                placeholder="Enter Staff PIN (2424)"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 font-mono text-base font-semibold text-slate-900 outline-none focus:border-[#0B5ED7] focus:bg-white"
              />
            </div>

            {staffLoginErr && (
              <p className="text-xs font-semibold text-red-600">
                {staffLoginErr}
              </p>
            )}

            <button
              type="submit"
              disabled={!turnstileReady || staffLoggingIn || staffPinInput.length < 4}
              className="min-h-[48px] w-full rounded-xl bg-[#003876] text-sm font-bold text-white transition hover:bg-[#0B5ED7] disabled:bg-slate-300"
            >
              {staffLoggingIn ? "Verifying..." : "Enter Staff Console"}
            </button>
          </form>

          <div className="mt-4 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-[#0B5ED7] hover:underline"
            >
              Bumalik sa Landing Page
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const navTabs: Array<{
    id: ConsoleTab;
    label: string;
    icon: typeof UserCheck;
    badge?: string;
  }> = [
    { id: "desk", label: "Counter Desk", icon: UserCheck },
    {
      id: "queue",
      label: "Live Queue",
      icon: ListChecks,
      badge: String(BRANCH_INCOMING_QUEUE.length),
    },
    { id: "impact", label: "Branch Impact", icon: LayoutDashboard },
    { id: "assist", label: "Teller Assist", icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-[#F2F2F7] text-[#1C1C1E]">
      {/* Clean Responsive Toolbar — No Overlapping Controls */}
      <header className="sticky top-0 z-20 border-b border-[#E5E5EA] bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1160px] px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand Identity */}
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#003876] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-sm font-bold tracking-tight text-[#1C1C1E] sm:text-base">
                    Branch Staff Console
                  </h1>
                  <span className="rounded-full bg-[#EDF5FC] px-2.5 py-0.5 text-[11px] font-semibold text-[#003876]">
                    {activeBranch.name}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                    Demo
                  </span>
                </div>
                <p className="text-xs text-[#636366]">
                  Counter 2 • Sample data only
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/settings"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#F2F2F7] px-3 py-2 text-xs font-semibold text-[#1C1C1E] hover:bg-[#E5E5EA]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Settings</span>
              </Link>
              <Link
                href={`/card/${card.cardId}?p=${card.points}&q=${card.queueNumber}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#003876] px-3 py-2 text-xs font-semibold text-white active:opacity-85"
              >
                <Nfc className="h-3.5 w-3.5 text-[#F5B700]" />
                <span>24K Card</span>
              </Link>
              <Link
                href="/app"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#003876] ring-1 ring-[#E5E5EA] hover:bg-[#F2F2F7]"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>PWA</span>
              </Link>
            </div>
          </div>

          {/* Window / Category Switcher Bar */}
          <nav
            aria-label="Console Sections"
            className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#003876] text-white shadow-xs"
                      : "bg-[#F2F2F7] text-[#636366] hover:bg-[#E5E5EA]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white text-[#003876]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] space-y-5 px-4 py-5 sm:px-6">
        {statusBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#1D8A4E]/30 bg-[#E8F5E9] px-4 py-3 text-sm font-medium text-[#1D8A4E]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="shrink-0 text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* =================================================================
            WINDOW 1: COUNTER DESK (Focused Pass Lookup + Customer Prep Card)
            ================================================================= */}
        {activeTab === "desk" && (
          <div className="space-y-5">
            {/* Compact Pass Lookup Bar */}
            <section className="ios-card p-4 sm:p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadPass(lookupInput);
                }}
                className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E93]" />
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                    placeholder="Enter 6-char Handoff Code (e.g. LHUI-7K4M)"
                    className="w-full rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] py-2.5 pl-10 pr-4 font-mono text-sm font-semibold text-[#1C1C1E] outline-none focus:border-[#0B5ED7] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-[#003876] px-5 py-2.5 text-sm font-semibold text-white active:opacity-90"
                >
                  Load Prep Card
                </button>
              </form>
              {lookupError && (
                <p className="mt-2 text-xs font-medium text-[#D70015]">
                  {lookupError}
                </p>
              )}
            </section>

            {/* Focused High-Contrast Customer Prep Card */}
            <section className="ios-card overflow-hidden">
              {/* High-Contrast Navy Customer Header */}
              <div className="bg-gradient-to-r from-[#003876] to-[#0B5ED7] px-5 py-5 text-white sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        {pass.passCode}
                      </span>
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
                        Queue #{card.queueNumber}
                      </span>
                      {pass.workCritical && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B700] px-2.5 py-0.5 text-xs font-bold text-[#003876]">
                          <Briefcase className="h-3 w-3" />
                          Work-Essential
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight">
                      {pass.customerName}
                    </h2>
                    <p className="text-sm text-blue-100">
                      {pass.itemName} • {pass.renewals} renewals • {pass.daysLeft}{" "}
                      days left • {activeBranch.name}
                    </p>
                  </div>

                  {/* Primary Focal Metric: Remaining Balance */}
                  <div className="rounded-2xl bg-white/12 px-4 py-3 text-right backdrop-blur-xs">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                      Remaining to Redeem
                    </p>
                    <p className="mt-0.5 text-3xl font-bold text-white tabular-nums">
                      {formatPeso(progress.remainingAmount)}
                    </p>
                    <p className="text-xs text-amber-300 tabular-nums">
                      {formatPeso(progress.savedAmount)} saved ({progress.fundedPct}%)
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-5 p-5 sm:p-6">
                {/* Secondary Key Numbers + Risk Status */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-[#F2F2F7] p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-[#636366]">
                      Net Redeem Today
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#1C1C1E] tabular-nums">
                      {formatPeso(costs.redeemToday)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#F2F2F7] p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-[#636366]">
                      Principal
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#1C1C1E] tabular-nums">
                      {formatPeso(pass.principal)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-200/80">
                    <p className="text-[11px] font-semibold uppercase text-amber-800">
                      24K Card ({card.cardId})
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#1C1C1E] tabular-nums">
                      {card.points} pts
                    </p>
                    <p className="text-[11px] font-semibold text-[#1D8A4E] tabular-nums">
                      −{formatPesoExact(discountPeso)} off
                    </p>
                  </div>
                  <div
                    className={`rounded-2xl p-3.5 ${
                      risk.overallLevel === "red"
                        ? "bg-red-50 text-[#D70015]"
                        : risk.overallLevel === "yellow"
                          ? "bg-amber-50 text-[#C97000]"
                          : "bg-emerald-50 text-[#1D8A4E]"
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase opacity-80">
                      Debt-Trap Risk
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-lg font-bold uppercase">
                      {risk.overallLevel === "red" ? (
                        <ShieldAlert className="h-5 w-5" />
                      ) : risk.overallLevel === "yellow" ? (
                        <AlertTriangle className="h-5 w-5" />
                      ) : (
                        <ShieldCheck className="h-5 w-5" />
                      )}
                      <span>{risk.overallLevel}</span>
                    </div>
                  </div>
                </div>

                {/* Live NFC Actions */}
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleAwardPoints}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#F5B700] px-4 py-3 text-sm font-bold text-[#1C1C1E] shadow-xs transition hover:brightness-95 disabled:opacity-60"
                  >
                    <Award className="h-4 w-4" />
                    <span>+50 Good-Payer Points</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleCallQueue}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#003876] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B5ED7] disabled:opacity-60"
                  >
                    <BellRing className="h-4 w-4" />
                    <span>
                      {card.queueStatus === "serving"
                        ? `Now Serving ${card.queueNumber} — ${card.counterLabel ?? "Counter 2"}`
                        : `Call ${card.queueNumber} (Counter 2)`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={handleResetCard}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-3 text-xs font-semibold text-[#636366] ring-1 ring-[#E5E5EA] hover:bg-[#F2F2F7]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* 3 Recommended Teller Talking Points */}
                <div className="border-t border-[#E5E5EA] pt-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-[#0B5ED7]" />
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#1C1C1E]">
                        3 Recommended Teller Talking Points (Read Aloud)
                      </h3>
                    </div>
                    <span className="rounded-full bg-[#F2F2F7] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#636366]">
                      {talkingSource === "gemini"
                        ? "Gemini 2.5"
                        : "Local Engine"}
                    </span>
                  </div>

                  <ol className="mt-3 space-y-2.5">
                    {talkingPoints.map((point, idx) => (
                      <li
                        key={idx}
                        className="flex gap-3 rounded-2xl bg-[#F2F2F7] p-3.5 text-sm leading-relaxed text-[#1C1C1E]"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#003876] text-xs font-bold text-white tabular-nums">
                          {idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ol>

                  <p className="mt-3 text-[11px] text-[#8E8E93]">
                    {costs.disclaimer}
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* =================================================================
            WINDOW 2: LIVE INCOMING QUEUE
            ================================================================= */}
        {activeTab === "queue" && (
          <section className="ios-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5E5EA] px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-[#1C1C1E]">
                  Live Incoming Handoff Queue
                </h2>
                <p className="text-xs text-[#636366]">
                  Tap any customer to open their Counter Desk Prep Card
                </p>
              </div>
              <span className="rounded-full bg-[#E8F5E9] px-3 py-1 text-xs font-semibold text-[#1D8A4E]">
                Live
              </span>
            </div>

            <ul className="divide-y divide-[#E5E5EA]">
              {BRANCH_INCOMING_QUEUE.map((row) => {
                const isActive = row.passCode === pass.passCode;
                const isServing =
                  row.cardId === card.cardId && card.queueStatus === "serving";
                return (
                  <li key={row.passCode}>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupInput(row.passCode);
                        if (row.passCode === MARITES_TICKET.passCode) {
                          loadPass(row.passCode);
                        }
                        setActiveTab("desk");
                      }}
                      className={`flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[#F2F2F7] ${
                        isActive ? "bg-[#EDF5FC]/60" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <span className="rounded-lg bg-[#003876] px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                            {row.queueNumber}
                          </span>
                          <span className="text-sm font-bold text-[#1C1C1E]">
                            {row.customerName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#636366]">
                          {row.itemName} • {row.intent} • {row.slotTime}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        {isServing ? (
                          <span className="inline-flex items-center rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-xs font-semibold text-[#1D8A4E]">
                            Now Serving — Counter 2
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                              row.riskLevel === "red"
                                ? "bg-red-50 text-[#D70015]"
                                : row.riskLevel === "yellow"
                                  ? "bg-amber-50 text-[#C97000]"
                                  : "bg-emerald-50 text-[#1D8A4E]"
                            }`}
                          >
                            {row.riskLevel} risk
                          </span>
                        )}
                        <p className="mt-1 font-mono text-[11px] text-[#8E8E93]">
                          {row.passCode}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* =================================================================
            WINDOW 3: BRANCH IMPACT ANALYTICS
            ================================================================= */}
        {activeTab === "impact" && (
          <div className="space-y-5">
            <section
              aria-label="Branch Impact KPIs"
              className="grid grid-cols-2 gap-3.5 lg:grid-cols-4"
            >
              <div className="ios-card p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#636366]">
                    Expected Visits
                  </p>
                  <Users className="h-4 w-4 text-[#0B5ED7]" />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#003876] tabular-nums">
                  24
                </p>
                <p className="mt-1 text-xs text-[#636366]">
                  Pre-registered passes (Demo)
                </p>
              </div>

              <div className="ios-card p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#636366]">
                    Tickets at Risk
                  </p>
                  <AlertTriangle className="h-4 w-4 text-[#C97000]" />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#C97000] tabular-nums">
                  11
                </p>
                <p className="mt-1 text-xs text-[#636366]">
                  2+ renewals or &lt;14d left
                </p>
              </div>

              <div className="ios-card p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#636366]">
                    Redeem vs Renew
                  </p>
                  <TrendingDown className="h-4 w-4 text-[#1D8A4E]" />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#1D8A4E] tabular-nums">
                  68%{" "}
                  <span className="text-base font-medium text-[#8E8E93]">
                    / 32%
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#636366]">
                  Target via partial ipon (Demo)
                </p>
              </div>

              <div className="ios-card p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#636366]">
                    Staff Time Saved
                  </p>
                  <Clock className="h-4 w-4 text-[#003876]" />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#003876] tabular-nums">
                  7.5{" "}
                  <span className="text-sm font-medium text-[#636366]">
                    min/cust
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-[#8E8E93]">
                  10m manual − 2.5m Prep Card
                </p>
              </div>
            </section>

            {/* Unredeemed Inventory Trend Bar Chart */}
            <section className="ios-card p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#003876]" />
                  <h2 className="text-base font-bold text-[#1C1C1E]">
                    Unredeemed Inventory Trend
                  </h2>
                </div>
                <span className="rounded-full bg-[#F2F2F7] px-2.5 py-0.5 text-[11px] font-semibold uppercase text-[#636366]">
                  Mock Data
                </span>
              </div>
              <p className="mt-1 text-xs text-[#636366]">
                Monthly share of matured tickets entering auction storage
              </p>

              <div className="mt-6 flex h-44 items-end justify-between gap-3 px-1">
                {BRANCH_INVENTORY_TREND_MOCK.map((bar) => (
                  <div
                    key={bar.month}
                    className="flex flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="text-xs font-bold text-[#003876] tabular-nums">
                      {bar.unredeemedPct}%
                    </span>
                    <div className="flex h-32 w-full items-end rounded-xl bg-[#F2F2F7] p-1">
                      <div
                        className="w-full rounded-lg bg-[#003876] transition-all"
                        style={{
                          height: `${Math.min(100, bar.unredeemedPct * 2.5)}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#636366]">
                      {bar.month}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* =================================================================
            WINDOW 4: LHUI TELLER ASSIST Q&A
            ================================================================= */}
        {activeTab === "assist" && (
          <section className="ios-card p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#0B5ED7]" />
                  <h2 className="text-base font-bold text-[#1C1C1E]">
                    Lhui Teller Assist
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#636366]">
                  Ask plain-language questions and read the warm Taglish/Bisaya
                  script aloud for {pass.customerName}.
                </p>
              </div>
              <span className="rounded-full bg-[#F2F2F7] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#636366]">
                {assistSource === "gemini" ? "Gemini 2.5" : "Local Engine"}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {[
                "Bakit ganito kalaki ang babayaran niya?",
                "Paano ipaliwanag ang PD 114?",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAskTellerAssist(preset)}
                  className="rounded-full bg-[#EDF5FC] px-3 py-1.5 text-xs font-semibold text-[#003876] hover:bg-blue-100"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskTellerAssist();
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={staffQuestion}
                onChange={(e) => setStaffQuestion(e.target.value)}
                placeholder="Ask Lhui for a Taglish/Bisaya script..."
                className="flex-1 rounded-xl border border-[#E5E5EA] bg-[#F2F2F7] px-4 py-2.5 text-sm text-[#1C1C1E] outline-none focus:border-[#0B5ED7] focus:bg-white"
              />
              <button
                type="submit"
                disabled={assistLoading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#003876] px-4 py-2.5 text-sm font-semibold text-white active:opacity-85 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>Ask</span>
              </button>
            </form>

            {assistAnswer && (
              <div className="mt-4 rounded-2xl border border-[#0B5ED7]/20 bg-[#EDF5FC] p-4 text-sm leading-relaxed text-[#1C1C1E]">
                {assistAnswer}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
