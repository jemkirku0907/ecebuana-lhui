"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Info,
  MessageSquareText,
  Nfc,
  PiggyBank,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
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
import { runLhuiLocalFallback } from "@/lib/lhuiFallback";
import { apiUrl } from "@/lib/basePath";

type SmsTab = "3d" | "1d" | "due";
type DepositChannel = "GCash" | "Maya" | "eCebuana";

export function CustomerPwaClient() {
  const searchParams = useSearchParams();
  const urlPts = Number(searchParams.get("pts") ?? "");
  const urlApply24k = searchParams.get("apply24k") === "1";

  const [locale, setLocale] = useState<SupportedLocale>("tl");
  const [ticket, setTicket] = useState<PawnTicketDemo>(MARITES_TICKET);
  const [points24k, setPoints24k] = useState<number>(
    Number.isFinite(urlPts) && urlPts > 0 ? urlPts : INITIAL_CARD_STATE.points
  );
  const [apply24kDiscount, setApply24kDiscount] = useState<boolean>(
    urlApply24k || true
  );
  const [incomeAck, setIncomeAck] = useState<boolean>(false);
  const [smsTab, setSmsTab] = useState<SmsTab>("3d");
  const [lastDepositNote, setLastDepositNote] = useState<string | null>(null);
  const [repChecked, setRepChecked] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);
  const [aiRationale, setAiRationale] = useState<string>("");
  const [aiSource, setAiSource] = useState<"gemini" | "local-fallback">(
    "local-fallback"
  );

  const t = useMemo(() => getDictionary(locale), [locale]);

  // Sync live 24K points from /api/card/24K-8841
  const syncCardPoints = useCallback(async () => {
    try {
      const res = await fetch(apiUrl(`/api/card/${encodeURIComponent(ticket.cardId)}`), {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { card?: CardState };
      if (json.card && typeof json.card.points === "number") {
        setPoints24k(json.card.points);
      }
    } catch {
      // Offline-safe: keep current points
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

  // Fetch 1-line AI Value Range rationale via /api/lhui (with deterministic local fallback)
  useEffect(() => {
    const localDefault = runLhuiLocalFallback("value_range", {
      locale,
      itemName: ticket.itemName,
      principal: ticket.principal,
      monthlyRate: ticket.monthlyRate,
      renewals: ticket.renewals,
      daysLeft: ticket.daysLeft,
      points24k,
      savedAmount: ticket.savedAmount,
      workCritical: ticket.workCritical,
      aiValueLow: ticket.aiValueLow,
      aiValueHigh: ticket.aiValueHigh,
    });
    setAiRationale(localDefault.valueRange?.rationale ?? "");

    let cancelled = false;
    fetch(apiUrl("/api/lhui"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "value_range",
        context: {
          locale,
          itemName: ticket.itemName,
          principal: ticket.principal,
          monthlyRate: ticket.monthlyRate,
          renewals: ticket.renewals,
          daysLeft: ticket.daysLeft,
          points24k,
          savedAmount: ticket.savedAmount,
          workCritical: ticket.workCritical,
          aiValueLow: ticket.aiValueLow,
          aiValueHigh: ticket.aiValueHigh,
        },
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (json: {
          source?: "gemini" | "local-fallback";
          data?: { valueRange?: { rationale?: string } };
        } | null) => {
          if (cancelled || !json?.data?.valueRange?.rationale) return;
          setAiRationale(json.data.valueRange.rationale);
          setAiSource(json.source ?? "local-fallback");
        }
      )
      .catch(() => {
        // Local fallback already rendered
      });

    return () => {
      cancelled = true;
    };
  }, [
    locale,
    ticket.itemName,
    ticket.principal,
    ticket.monthlyRate,
    ticket.renewals,
    ticket.daysLeft,
    ticket.savedAmount,
    ticket.workCritical,
    ticket.aiValueLow,
    ticket.aiValueHigh,
    points24k,
  ]);

  // Persist pass updates to /api/pass/LHUI-7K4M so /branch stays live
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

  const handleLoadMarites = () => {
    setTicket(MARITES_TICKET);
    setApply24kDiscount(true);
    setIncomeAck(false);
    setLastDepositNote(null);
    syncPassToServer(MARITES_TICKET);
    syncCardPoints();
  };

  const handleResetDemo = async () => {
    setTicket(MARITES_TICKET);
    setPoints24k(INITIAL_CARD_STATE.points);
    setApply24kDiscount(true);
    setIncomeAck(false);
    setLastDepositNote(null);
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
      // Ignore offline errors
    }
  };

  const handleSelectPlan = (tier: PlanTier) => {
    const next = { ...ticket, selectedPlan: tier };
    setTicket(next);
    if (tier !== "fast") {
      setIncomeAck(false);
    }
    syncPassToServer(next);
  };

  const handleSimulateDeposit = (channel: DepositChannel) => {
    const amount = activePlan.dailyAmount;
    const nextSaved = Math.min(costs.redeemToday, ticket.savedAmount + amount);
    const next = { ...ticket, savedAmount: nextSaved };
    setTicket(next);
    setLastDepositNote(
      `+${formatPeso(amount)} via ${channel} (Demo) added to partial ipon.`
    );
    syncPassToServer(next);
  };

  const handleToggleMicroSavings = () => {
    const next = { ...ticket, microSavingsEnrolled: !ticket.microSavingsEnrolled };
    setTicket(next);
    syncPassToServer(next);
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

  // SVG Ring geometry (Apple Fitness style)
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (progress.fundedPct / 100) * ringCircumference;

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F2F2F7] px-4 pb-14 pt-4">
      {/* Top Bar: Brand + Quick Nav */}
      <header className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00338D]">
            {t.appTitle}
          </p>
          <h1 className="text-lg font-bold tracking-tight text-[#1C1C1E]">
            {t.appSubtitle}
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            href={`/card/${ticket.cardId}?p=${points24k}&q=${ticket.queueNumber}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#00338D] px-2.5 py-1.5 text-[11px] font-semibold text-white active:opacity-80"
          >
            <Nfc className="h-3.5 w-3.5 text-[#F5B700]" />
            <span>24K</span>
          </Link>
          <Link
            href="/branch"
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#00338D] ring-1 ring-[#E5E5EA] active:bg-[#F2F2F7]"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Branch</span>
          </Link>
        </div>
      </header>

      {/* Native iOS Segmented Language Control (0ms Static Switch) */}
      <div
        role="tablist"
        aria-label="Language"
        className="mb-3 grid grid-cols-3 rounded-xl bg-[#E5E5EA]/80 p-1 text-xs font-semibold"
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
            className={`rounded-lg py-1.5 transition ${
              locale === lang.id
                ? "bg-white text-[#1C1C1E] shadow-xs"
                : "text-[#636366]"
            }`}
          >
            {lang.label}
          </button>
        ))}
      </div>

      {/* Demo Controls + Active 24K Discount Pill */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleLoadMarites}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#00338D] ring-1 ring-[#E5E5EA] active:bg-[#F2F2F7]"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>{t.demoMarites}</span>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-xs font-medium text-[#636366] ring-1 ring-[#E5E5EA] active:bg-[#F2F2F7]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t.resetDemo}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setApply24kDiscount((prev) => !prev)}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold tabular-nums transition ${
            apply24kDiscount
              ? "bg-[#F5B700]/20 text-[#8A6500] ring-1 ring-[#F5B700]/50"
              : "bg-white text-[#636366] ring-1 ring-[#E5E5EA]"
          }`}
        >
          <CreditCard className="h-3 w-3" />
          <span>
            {apply24kDiscount
              ? `−${formatPeso(costs.pointsDiscount)} 24K`
              : "Apply 24K"}
          </span>
        </button>
      </div>

      <div className="space-y-4">
        {/* 1. Pawn Ticket Overview + Work-Essential + AI Value Range */}
        <section className="ios-card p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00338D]/10 text-[#00338D]">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#636366]">
                  {t.ticketOverview}
                </p>
                <h2 className="text-base font-bold text-[#1C1C1E]">
                  {ticket.itemName}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = { ...ticket, workCritical: !ticket.workCritical };
                setTicket(next);
                syncPassToServer(next);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                ticket.workCritical
                  ? "bg-[#00338D]/10 text-[#00338D]"
                  : "bg-[#F2F2F7] text-[#636366]"
              }`}
            >
              <Briefcase className="h-3 w-3" />
              <span>{ticket.workCritical ? t.workEssentialBadge : "Non-Work"}</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl bg-[#F2F2F7] p-3 text-center">
            <div>
              <p className="text-[10px] font-medium text-[#636366]">
                {t.principalLabel}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#1C1C1E] tabular-nums">
                {formatPeso(ticket.principal)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#636366]">
                {t.rateLabel}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#1C1C1E] tabular-nums">
                {Math.round(ticket.monthlyRate * 100)}%/mo
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#636366]">
                {t.renewalsLabel}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#C97000] tabular-nums">
                {ticket.renewals}x
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#636366]">
                {t.daysLeftLabel}
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#1C1C1E] tabular-nums">
                {ticket.daysLeft}d
              </p>
            </div>
          </div>

          {ticket.workCritical && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#0052CC]/8 px-3 py-2 text-xs">
              <span className="font-medium text-[#00338D]">
                {t.weeklyIncomeAtRisk}
              </span>
              <span className="font-bold text-[#00338D] tabular-nums">
                {formatPeso(ticket.weeklyIncomeAtRisk)}/wk
              </span>
            </div>
          )}

          {/* AI Market Value Range */}
          <div className="mt-3.5 rounded-2xl border border-[#E5E5EA] bg-[#FAFAFC] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#0052CC]" />
                <p className="text-xs font-semibold text-[#1C1C1E]">
                  {t.aiValueRangeTitle}
                </p>
              </div>
              <span className="rounded-full bg-[#1D8A4E]/12 px-2 py-0.5 text-[10px] font-semibold text-[#1D8A4E]">
                {t.confidenceHigh}
              </span>
            </div>
            <p className="mt-1 text-lg font-bold text-[#1C1C1E] tabular-nums">
              {formatPeso(ticket.aiValueLow)} – {formatPeso(ticket.aiValueHigh)}
            </p>
            {aiRationale && (
              <p className="mt-1 text-xs leading-relaxed text-[#636366]">
                {aiRationale}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between text-[10px] text-[#8E8E93]">
              <span>{t.aiEstimateDisclaimer}</span>
              <span className="uppercase">
                {aiSource === "gemini" ? "Gemini 2.5" : "Local Engine"}
              </span>
            </div>
          </div>
        </section>

        {/* 2. True Cost & Horizontal Renewal Trap Meter */}
        <section className="ios-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1C1E]">
              {t.trueCostTitle}
            </h2>
            {apply24kDiscount && (
              <span className="rounded-full bg-[#F5B700]/20 px-2 py-0.5 text-[10px] font-semibold text-[#8A6500] tabular-nums">
                {interpolate(t.card24kApplied, {
                  discount: formatPesoExact(costs.pointsDiscount),
                })}
              </span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {/* Redeem Today */}
            <div className="rounded-2xl border-2 border-[#00338D] bg-[#00338D]/5 p-3">
              <p className="text-[10px] font-semibold uppercase text-[#00338D]">
                {t.redeemToday}
              </p>
              <p className="mt-1 text-base font-bold text-[#00338D] tabular-nums">
                {formatPeso(costs.redeemToday)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#1D8A4E]">
                {apply24kDiscount ? t.with24kDiscount : "Standard"}
              </p>
            </div>

            {/* Last Day Dec 20 */}
            <div className="rounded-2xl border border-[#E5E5EA] bg-white p-3">
              <p className="text-[10px] font-semibold uppercase text-[#636366]">
                {t.lastDayLabel} {ticket.dueDateLabel}
              </p>
              <p className="mt-1 text-base font-bold text-[#1C1C1E] tabular-nums">
                {formatPeso(costs.redeemLastDay)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#8E8E93] tabular-nums">
                +{formatPeso(costs.savingsIfRedeemTodayVsLastDay)} later
              </p>
            </div>

            {/* Renew Today */}
            <div className="rounded-2xl border border-[#FF3B30]/30 bg-[#FF3B30]/5 p-3">
              <p className="text-[10px] font-semibold uppercase text-[#D70015]">
                {t.renewToday}
              </p>
              <p className="mt-1 text-base font-bold text-[#D70015] tabular-nums">
                {formatPeso(costs.renewToday)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#D70015]">
                {t.principalUnchanged}
              </p>
            </div>
          </div>

          {/* Horizontal Renewal Trap Meter */}
          <div className="mt-4 rounded-2xl bg-[#F2F2F7] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#1C1C1E]">
                {t.renewalTrapTitle}
              </p>
              <span className="text-[11px] font-semibold text-[#D70015] tabular-nums">
                {ticket.renewals}x = {formatPeso(costs.paidSoFarOnRenewals)}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {costs.renewalTrapSteps.map((step) => {
                const isCurrent = step.renewalCount === ticket.renewals;
                const barColor =
                  step.renewalCount === 1
                    ? "bg-[#FF9500]"
                    : step.renewalCount === 2
                      ? "bg-[#C97000]"
                      : "bg-[#D70015]";
                return (
                  <div
                    key={step.renewalCount}
                    className={`rounded-xl p-2 ${
                      isCurrent
                        ? "bg-white ring-1 ring-[#D70015]/40"
                        : "bg-white/60"
                    }`}
                  >
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5EA]">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{
                          width: `${Math.min(100, step.pctOfPrincipal)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-[10px] font-medium text-[#636366]">
                      {step.renewalCount === 1
                        ? t.renewalCount1
                        : step.renewalCount === 2
                          ? t.renewalCount2
                          : t.renewalCount3}
                    </p>
                    <p className="text-xs font-bold text-[#1C1C1E] tabular-nums">
                      {formatPeso(step.cumulativeFees)}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="mt-2.5 text-xs font-medium leading-snug text-[#D70015]">
              {interpolate(t.renewalTrapCaption, {
                paid: formatPeso(costs.paidSoFarOnRenewals),
                principal: formatPeso(costs.principal),
              })}
            </p>
          </div>

          <p className="mt-2.5 text-[11px] text-[#8E8E93]">{t.disclaimer}</p>
        </section>

        {/* 3. Income-Based Ipon Plans + Explainable Debt-Trap Guard */}
        <section className="ios-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1C1C1E]">
              {t.iponPlansTitle}
            </h2>
            <span className="text-xs font-medium text-[#636366] tabular-nums">
              {t.dailyIncomeLabel}: {formatPeso(ticket.dailyIncome)}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {plans.map((plan) => {
              const selected = plan.id === ticket.selectedPlan;
              const isDanger = plan.incomePct > 50;
              const label =
                plan.id === "light"
                  ? t.planLight
                  : plan.id === "balanced"
                    ? t.planBalanced
                    : t.planFast;

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`relative rounded-2xl p-3 text-left transition ${
                    selected
                      ? isDanger
                        ? "border-2 border-[#D70015] bg-[#FF3B30]/8"
                        : "border-2 border-[#00338D] bg-[#00338D]/6"
                      : "border border-[#E5E5EA] bg-white"
                  }`}
                >
                  {plan.recommended && (
                    <span className="mb-1 inline-block rounded-full bg-[#1D8A4E] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                      {t.recommended}
                    </span>
                  )}
                  <p className="text-xs font-semibold text-[#636366]">{label}</p>
                  <p className="mt-0.5 text-base font-bold text-[#1C1C1E] tabular-nums">
                    {formatPeso(plan.dailyAmount)}
                    <span className="text-[10px] font-normal text-[#636366]">
                      {t.perDay}
                    </span>
                  </p>
                  <p
                    className={`mt-1 text-[10px] font-semibold tabular-nums ${
                      isDanger
                        ? "text-[#D70015]"
                        : plan.incomePct > 30
                          ? "text-[#C97000]"
                          : "text-[#1D8A4E]"
                    }`}
                  >
                    {plan.incomePct}% {t.ofIncome}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#8E8E93] tabular-nums">
                    ~{plan.daysNeeded} {t.daysNeeded}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Explainable Debt-Trap Guard */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {risk.overallLevel === "red" ? (
                  <ShieldAlert className="h-4 w-4 text-[#D70015]" />
                ) : risk.overallLevel === "yellow" ? (
                  <AlertTriangle className="h-4 w-4 text-[#C97000]" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-[#1D8A4E]" />
                )}
                <p className="text-xs font-bold text-[#1C1C1E]">
                  {t.debtTrapGuardTitle}
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  risk.overallLevel === "red"
                    ? "bg-[#FF3B30]/12 text-[#D70015]"
                    : risk.overallLevel === "yellow"
                      ? "bg-[#FF9500]/15 text-[#C97000]"
                      : "bg-[#34C759]/15 text-[#1D8A4E]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    risk.overallLevel === "red"
                      ? "bg-[#FF3B30]"
                      : risk.overallLevel === "yellow"
                        ? "bg-[#FF9500]"
                        : "bg-[#34C759]"
                  }`}
                />
                {risk.overallLevel}
              </span>
            </div>

            {risk.alerts.map((alert) => {
              const isRed = alert.level === "red";
              let message = "";
              if (alert.id === "renewals_caution") {
                message = interpolate(t.alertRenewalsCaution, {
                  renewals: ticket.renewals,
                });
              } else if (alert.id === "renewals_danger") {
                message = interpolate(t.alertRenewalsDanger, {
                  renewals: ticket.renewals,
                });
              } else if (alert.id === "income_caution") {
                message = interpolate(t.alertIncomeCaution, {
                  pct: risk.planIncomePct,
                });
              } else if (alert.id === "income_danger") {
                message = interpolate(t.alertIncomeDanger, {
                  pct: risk.planIncomePct,
                });
              } else if (alert.id === "timeline_danger") {
                message = t.alertTimelineDanger;
              } else if (alert.id === "pd114_advisory") {
                message = `${t.alertPd114Title}: ${t.alertPd114Body}`;
              }

              return (
                <div
                  key={alert.id}
                  className={`rounded-2xl p-3 text-xs leading-relaxed ${
                    isRed
                      ? "border border-[#FF3B30]/30 bg-[#FF3B30]/8 text-[#9E0010]"
                      : "border border-[#FF9500]/30 bg-[#FF9500]/10 text-[#8F4F00]"
                  }`}
                >
                  <p className="font-medium">{message}</p>
                  {alert.requiresAck && (
                    <div className="mt-2.5">
                      {!incomeAck ? (
                        <button
                          type="button"
                          onClick={() => setIncomeAck(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D70015] px-3 py-1.5 text-xs font-semibold text-white active:opacity-85"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.acknowledgeButton}</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D8A4E]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t.acknowledgedBadge}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Simulated Partial Ipon (Apple Fitness Ring) + SMS Reminder Preview */}
        <section className="ios-card p-5">
          <h2 className="text-sm font-bold text-[#1C1C1E]">
            {t.partialIponTitle}
          </h2>

          <div className="mt-4 flex items-center gap-4">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  stroke="#E5E5EA"
                  strokeWidth="10"
                  fill="none"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  stroke="#00338D"
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-[#1C1C1E] tabular-nums">
                  {progress.fundedPct}%
                </span>
                <span className="text-[10px] font-medium text-[#636366]">
                  {t.savedOfTarget}
                </span>
              </div>
            </div>

            <div className="flex-1">
              <p className="text-lg font-bold text-[#1C1C1E] tabular-nums">
                {formatPeso(progress.savedAmount)}{" "}
                <span className="text-xs font-medium text-[#8E8E93]">
                  / {formatPeso(progress.targetAmount)}
                </span>
              </p>
              <p className="mt-1 text-xs text-[#636366] tabular-nums">
                Remaining: {formatPeso(progress.remainingAmount)}
              </p>

              <p className="mt-3 text-[11px] font-semibold text-[#636366]">
                {t.simulateDeposit} (+{formatPeso(activePlan.dailyAmount)})
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(["GCash", "Maya", "eCebuana"] as const).map((channel) => (
                  <button
                    key={channel}
                    type="button"
                    disabled={risk.requiresIncomeAck && !incomeAck}
                    onClick={() => handleSimulateDeposit(channel)}
                    className="rounded-xl bg-[#0052CC] px-2.5 py-1.5 text-[11px] font-semibold text-white transition active:opacity-80 disabled:cursor-not-allowed disabled:bg-[#8E8E93]/40"
                  >
                    {channel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {lastDepositNote && (
            <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-[#1D8A4E]/10 px-3 py-2 text-xs font-medium text-[#1D8A4E]">
              <Wallet className="h-3.5 w-3.5 shrink-0" />
              <span>{lastDepositNote}</span>
            </div>
          )}

          {/* SMS Reminder Preview */}
          <div className="mt-4 border-t border-[#E5E5EA] pt-4">
            <div className="flex items-center gap-1.5">
              <MessageSquareText className="h-4 w-4 text-[#00338D]" />
              <p className="text-xs font-bold text-[#1C1C1E]">
                {t.smsPreviewTitle}
              </p>
            </div>

            <div className="mt-2 grid grid-cols-3 rounded-xl bg-[#F2F2F7] p-1 text-[11px] font-semibold">
              {(
                [
                  { id: "3d", label: t.sms3Days },
                  { id: "1d", label: t.sms1Day },
                  { id: "due", label: t.smsDue },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSmsTab(tab.id)}
                  className={`rounded-lg py-1 transition ${
                    smsTab === tab.id
                      ? "bg-white text-[#1C1C1E] shadow-xs"
                      : "text-[#636366]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 rounded-2xl bg-[#F2F2F7] p-3 text-xs leading-relaxed text-[#1C1C1E]">
              {smsText}
            </div>
          </div>
        </section>

        {/* 5. Branch Handoff Pass + QR */}
        <section className="ios-card p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1C1C1E]">
                {t.handoffTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#636366]">
                {t.handoffSubtitle}
              </p>
            </div>
            <span className="rounded-full bg-[#00338D]/10 px-2.5 py-1 text-[11px] font-bold text-[#00338D] tabular-nums">
              {t.queueLabel} {ticket.queueNumber}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-[#E5E5EA] bg-[#FAFAFC] p-4">
            <div className="rounded-xl bg-white p-2 ring-1 ring-[#E5E5EA]">
              <QRCodeSVG
                value={`https://ecebuana-lhui.vercel.app/branch?code=${ticket.passCode}`}
                size={84}
                fgColor="#001B47"
              />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#636366]">
                Handoff Code
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold tracking-wider text-[#00338D] tabular-nums">
                {ticket.passCode}
              </p>
              <p className="mt-1 text-xs font-medium text-[#1C1C1E]">
                {ticket.branchName}
              </p>
              <p className="text-xs text-[#636366] tabular-nums">
                {ticket.slotTime} • {t.queueLabel} {ticket.queueNumber} (Demo)
              </p>
            </div>
          </div>

          <Link
            href={`/branch?code=${ticket.passCode}`}
            className="mt-3 flex w-full items-center justify-between rounded-2xl bg-[#F2F2F7] px-4 py-3 text-xs font-semibold text-[#00338D] active:bg-[#E5E5EA]"
          >
            <span>Open Teller View for {ticket.passCode}</span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        </section>

        {/* 6. Tubos-to-Ipon (#LahatKasama Bridge — eCebuana Micro Savings) */}
        <section className="ios-card overflow-hidden border-[#00338D]/20">
          <div className="bg-gradient-to-r from-[#00338D] to-[#0052CC] px-5 py-4 text-white">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-[#F5B700]" />
              <p className="text-xs font-semibold uppercase tracking-wider text-[#F5B700]">
                #LahatKasama Bridge
              </p>
            </div>
            <h2 className="mt-1 text-base font-bold">{t.microSavingsTitle}</h2>
            <p className="mt-1 text-xs text-white/85">{t.microSavingsSubtitle}</p>
          </div>
          <div className="p-4">
            <button
              type="button"
              onClick={handleToggleMicroSavings}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold transition ${
                ticket.microSavingsEnrolled
                  ? "bg-[#1D8A4E]/12 text-[#1D8A4E]"
                  : "bg-[#00338D] text-white active:opacity-90"
              }`}
            >
              {ticket.microSavingsEnrolled ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.microSavingsDone}</span>
                </>
              ) : (
                <span>{t.microSavingsCta}</span>
              )}
            </button>
          </div>
        </section>

        {/* 7. Authorized Representative Checklist */}
        <section className="ios-card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#E5E5EA] px-5 py-3.5">
            <Info className="h-4 w-4 text-[#0052CC]" />
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#636366]">
              {t.repChecklistTitle}
            </h2>
          </div>
          <ul className="divide-y divide-[#E5E5EA]">
            {[t.repItem1, t.repItem2, t.repItem3].map((item, idx) => {
              const checked = repChecked[idx];
              return (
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
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left active:bg-[#F2F2F7]"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        checked
                          ? "border-[#1D8A4E] bg-[#1D8A4E] text-white"
                          : "border-[#8E8E93] bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="text-xs font-medium text-[#1C1C1E]">
                      {item}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <footer className="pb-2 text-center text-[11px] text-[#8E8E93]">
          {t.disclaimer}
        </footer>
      </div>
    </main>
  );
}
