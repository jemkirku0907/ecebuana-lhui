"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  History,
  PiggyBank,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import {
  loadGoals,
  loadPortfolio,
  loadTransactions,
  saveGoals,
  type PawnItemRecord,
  type SavingsGoalRecord,
  type TransactionRecord,
} from "@/lib/portfolio";
import { formatPeso } from "@/lib/cost";
import { usePreferences } from "@/lib/preferences";

type ToolTab = "calendar" | "history" | "goals" | "support";

const SUPPORT_FAQS = [
  {
    q: "Ano ang kaibahan ng Renew at Tubos (Redeem)?",
    a: "Sa Renew, interes at fees lang ang binabayaran kaya buo pa rin ang principal mo. Sa Tubos, nababayaran na ang buong principal at makukuha mo na ang gamit mo.",
  },
  {
    q: "Ano ang mangyayari kung hindi ako umabot sa maturity date?",
    a: "Sa ilalim ng PD 114, may 90-day grace period pagkatapos ng 30-day maturity bago ang auction. Makipag-ugnayan nang maaga sa branch at tingnan ang pawn ticket mo.",
  },
  {
    q: "Puwede bang ibang tao ang magtubos para sa akin?",
    a: "Oo. Kailangan ang pirmadong likod ng opisyal na pawn ticket, valid ID ng may-ari, at valid ID ng authorized representative.",
  },
];

export function ToolsHubClient() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as ToolTab | null) ?? "calendar";
  const { lang } = usePreferences();

  const [tab, setTab] = useState<ToolTab>(
    initialTab === "history" ||
      initialTab === "goals" ||
      initialTab === "support"
      ? initialTab
      : "calendar"
  );
  const [calendarRange, setCalendarRange] = useState<"week" | "month">("month");
  const [items, setItems] = useState<PawnItemRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [goals, setGoals] = useState<SavingsGoalRecord[]>([]);

  // New Goal Form
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("2000");
  const [newGoalCategory, setNewGoalCategory] = useState<
    "emergency" | "personal"
  >("emergency");

  // Support / Dispute Form
  const [disputeTicket, setDisputeTicket] = useState("Samsung Galaxy A54");
  const [disputeIssue, setDisputeIssue] = useState("");
  const [disputeSubmitted, setDisputeSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [repChecklist, setRepChecklist] = useState<[boolean, boolean, boolean]>([
    true,
    false,
    false,
  ]);

  useEffect(() => {
    setItems(loadPortfolio());
    setTransactions(loadTransactions());
    setGoals(loadGoals());
  }, []);

  const calendarEvents = useMemo(() => {
    const events: Array<{
      id: string;
      date: string;
      dayOffset: number;
      title: string;
      subtitle: string;
      kind: "deadline" | "ipon" | "renewal";
      urgent: boolean;
    }> = [];

    items.forEach((item, idx) => {
      events.push({
        id: `ev-due-${item.id}`,
        date: item.dueDateLabel,
        dayOffset: item.daysLeft,
        title: `Maturity: ${item.itemName}`,
        subtitle: `Principal ${formatPeso(item.principal)} (${item.daysLeft} days left)`,
        kind: "deadline",
        urgent: item.daysLeft <= 14,
      });
      events.push({
        id: `ev-ipon-${item.id}`,
        date: idx === 0 ? "Dec 04" : "Dec 06",
        dayOffset: idx === 0 ? 2 : 4,
        title: `Planned Ipon: ${item.itemName}`,
        subtitle:
          item.contributionCadence === "weekly"
            ? `Weekly target ${formatPeso(item.customContribution ?? 1500)}`
            : `Daily target ${formatPeso(item.customContribution ?? 260)}`,
        kind: "ipon",
        urgent: false,
      });
      events.push({
        id: `ev-ren-${item.id}`,
        date: item.dueDateLabel,
        dayOffset: Math.max(1, item.daysLeft - 2),
        title: `Renewal Check: ${item.itemName}`,
        subtitle: "Compare redeem vs renew before due date",
        kind: "renewal",
        urgent: item.daysLeft <= 10,
      });
    });

    const filtered =
      calendarRange === "week"
        ? events.filter((e) => e.dayOffset <= 7)
        : events;

    return filtered.sort((a, b) => a.dayOffset - b.dayOffset);
  }, [items, calendarRange]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newGoalName.trim();
    const target = Math.max(50, Number(newGoalTarget) || 1000);
    if (!name) return;
    const next: SavingsGoalRecord[] = [
      {
        id: `goal-${Date.now()}`,
        name,
        target,
        saved: 50,
        category: newGoalCategory,
      },
      ...goals,
    ];
    setGoals(next);
    saveGoals(next);
    setNewGoalName("");
  };

  const handleTopUpGoal = (goalId: string, delta: number) => {
    const next = goals.map((g) =>
      g.id === goalId
        ? { ...g, saved: Math.min(g.target, g.saved + delta) }
        : g
    );
    setGoals(next);
    saveGoals(next);
  };

  const handleSubmitDispute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeIssue.trim()) return;
    setDisputeSubmitted(true);
    setDisputeIssue("");
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F4F6F9] pb-24">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 pb-3 pt-3.5">
        <div className="flex items-center justify-between">
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#0B5ED7]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{lang === "en" ? "Back" : "Bumalik"}</span>
          </Link>
          <h1 className="text-base font-bold text-slate-900">
            eLhui Tools &amp; Support
          </h1>
          <Link
            href="/settings"
            aria-label="Open Settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </div>

        {/* 4 Clean Category Tabs */}
        <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
          {(
            [
              { id: "calendar", label: "Calendar", icon: Calendar },
              { id: "history", label: "History", icon: History },
              { id: "goals", label: "Goals", icon: PiggyBank },
              { id: "support", label: "Support", icon: HelpCircle },
            ] as const
          ).map((tItem) => {
            const Icon = tItem.icon;
            const active = tab === tItem.id;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setTab(tItem.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 transition ${
                  active
                    ? "bg-white text-[#003876] shadow-xs"
                    : "text-slate-500"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tItem.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="space-y-4 px-4 py-4">
        {/* TAB 1: FINANCIAL CALENDAR & DEADLINE TRACKER */}
        {tab === "calendar" && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Financial Calendar
              </h2>
              <div className="inline-flex rounded-xl bg-slate-200/80 p-0.5 text-xs font-semibold">
                {(["week", "month"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCalendarRange(r)}
                    className={`rounded-lg px-3 py-1 capitalize ${
                      calendarRange === r
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {calendarEvents.map((ev) => (
                <article
                  key={ev.id}
                  className={`rounded-2xl border bg-white p-4 shadow-xs ${
                    ev.urgent
                      ? "border-red-300 bg-red-50/40"
                      : "border-slate-200/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800 tabular-nums">
                      {ev.date}
                    </span>
                    {ev.urgent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                        <AlertTriangle className="h-3 w-3" />
                        Approaching
                      </span>
                    ) : (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0B5ED7]">
                        {ev.kind}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {ev.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">{ev.subtitle}</p>
                </article>
              ))}
            </div>
          </>
        )}

        {/* TAB 2: TRANSACTION HISTORY */}
        {tab === "history" && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Transaction History
              </h2>
              <span className="text-xs text-slate-500">
                Verified vs Simulated
              </span>
            </div>

            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {tx.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {tx.itemName} • {tx.date}
                    </p>
                    <span
                      className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        tx.verification === "verified"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {tx.verification === "verified"
                        ? "Verified (Ticket)"
                        : tx.verification === "manual"
                          ? "Manual Entry"
                          : "Simulated (Demo)"}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      tx.kind === "points" || tx.kind === "ipon"
                        ? "text-emerald-700"
                        : "text-slate-900"
                    }`}
                  >
                    {tx.kind === "points"
                      ? `+${tx.amount} pts`
                      : formatPeso(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* TAB 3: POST-REDEMPTION SAVINGS GOALS */}
        {tab === "goals" && (
          <>
            <section className="rounded-2xl bg-gradient-to-br from-[#003876] to-[#0A529E] p-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Ipon Mo Na Ngayon
              </p>
              <h2 className="mt-1 text-base font-bold">
                Post-Redemption Savings Goals
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-blue-100">
                Kapag natubos mo na ang sangla mo, ituloy ang ipon sa sariling
                emergency fund o Micro Savings (₱50 start, 1 valid ID, zero
                maintaining balance, Demo).
              </p>
            </section>

            <div className="space-y-3">
              {goals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.saved / Math.max(1, goal.target)) * 100)
                );
                return (
                  <article
                    key={goal.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        {goal.name}
                      </h3>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#0B5ED7]">
                        {goal.category}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-[#003876] tabular-nums">
                      {formatPeso(goal.saved)}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        / {formatPeso(goal.target)} ({pct}%)
                      </span>
                    </p>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTopUpGoal(goal.id, 100)}
                      className="mt-3 min-h-[42px] w-full rounded-xl bg-slate-100 text-xs font-semibold text-[#003876] hover:bg-slate-200"
                    >
                      +₱100 Simulated Deposit (Demo)
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Add New Goal Form */}
            <form
              onSubmit={handleAddGoal}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Add New Savings Goal
              </h3>
              <div className="mt-2.5 space-y-2.5">
                <input
                  type="text"
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  placeholder="Halimbawa: Pang-puhunan o Emergency"
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#0B5ED7] focus:bg-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={50}
                    value={newGoalTarget}
                    onChange={(e) => setNewGoalTarget(e.target.value)}
                    placeholder="Target (₱)"
                    className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 tabular-nums outline-none focus:border-[#0B5ED7] focus:bg-white"
                  />
                  <select
                    value={newGoalCategory}
                    onChange={(e) =>
                      setNewGoalCategory(
                        e.target.value as "emergency" | "personal"
                      )
                    }
                    className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
                  >
                    <option value="emergency">Emergency</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B5ED7] text-sm font-bold text-white"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Goal (Demo)</span>
                </button>
              </div>
            </form>
          </>
        )}

        {/* TAB 4: CUSTOMER SUPPORT & DISPUTE ASSISTANCE */}
        {tab === "support" && (
          <>
            {/* Report Incorrect Pawn Ticket Info */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Report Ticket Issue or Request Branch Help
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                May mali ba sa detalye ng pawn ticket o kailangan ng tulong sa
                branch? Ipadala ang inquiry dito (Demo).
              </p>

              {disputeSubmitted ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Na-log na ang support request mo (Demo). Makikita ito ng
                    branch counter staff.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleSubmitDispute} className="mt-3 space-y-2.5">
                  <select
                    value={disputeTicket}
                    onChange={(e) => setDisputeTicket(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
                  >
                    {items.map((it) => (
                      <option key={it.id} value={it.itemName}>
                        {it.itemName} ({it.passCode})
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={3}
                    value={disputeIssue}
                    onChange={(e) => setDisputeIssue(e.target.value)}
                    placeholder="Isulat ang maling detalye o tanong mo..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-[#0B5ED7] focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] w-full rounded-xl bg-[#003876] text-sm font-bold text-white"
                  >
                    Send Support Request (Demo)
                  </button>
                </form>
              )}
            </section>

            {/* FAQs */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <div className="border-b border-slate-100 px-4 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Frequently Asked Questions
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {SUPPORT_FAQS.map((faq, idx) => (
                  <div key={faq.q} className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-slate-900"
                    >
                      <span>{faq.q}</span>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                          openFaq === idx ? "rotate-90" : ""
                        }`}
                      />
                    </button>
                    {openFaq === idx && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {faq.a}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Authorized Representative Checklist */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <ShieldCheck className="h-4 w-4 text-[#0B5ED7]" />
                <span>Authorized Representative Checklist</span>
              </div>
              <ul className="mt-2.5 divide-y divide-slate-100">
                {[
                  "Pirmadong likod ng opisyal na pawn ticket",
                  "Valid Government ID ng may-ari (Owner)",
                  "Valid Government ID ng Representative",
                ].map((label, idx) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() =>
                        setRepChecklist((prev) => {
                          const next: [boolean, boolean, boolean] = [...prev];
                          next[idx] = !next[idx];
                          return next;
                        })
                      }
                      className="flex min-h-[44px] w-full items-center gap-2.5 text-left text-xs font-medium text-slate-800"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          repChecklist[idx]
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-300"
                        }`}
                      >
                        {repChecklist[idx] && (
                          <Check className="h-3 w-3 text-white" />
                        )}
                      </span>
                      <span>{label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
