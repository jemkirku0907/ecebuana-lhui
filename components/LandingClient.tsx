"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Calculator,
  ClipboardList,
  Clock,
  MapPin,
  QrCode,
  Settings,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { LhuiLogoMark } from "@/components/LhuiLogoMark";
import { usePreferences } from "@/lib/preferences";

const LANDING_COPY = {
  tl: {
    tagline: "Pawn to Ipon. Sangla na Walang Pinsala.",
    headline: "Tubusin ang sangla mo, nang walang pagkabaon sa utang.",
    subline:
      "Alamin ang tunay na gastos, magplano ayon sa kita, at ihanda ang lahat bago pumunta sa branch.",
    ctaStart: "Simulan",
    ctaContinue: "Ituloy",
    ctaBranch: "Hanapin ang branch",
    hint: "Puwede mong palitan ang wika sa Settings.",
    stepsTitle: "Paano ito gumagana",
    steps: [
      "1. Ilagay ang sangla mo",
      "2. Alamin ang True Cost at plano",
      "3. Dalhin ang Branch Pass sa branch",
    ],
    whyTitle: "Bakit nakakatulong si Lhui",
    why: [
      {
        title: "Malinaw na gastos",
        body: "Kita agad ang tubos ngayon kumpara sa paulit-ulit na renew.",
      },
      {
        title: "Plano ayon sa kita",
        body: "May proteksyon para hindi kapusin ang pang-araw-araw na puhunan.",
      },
      {
        title: "Mas mabilis sa branch",
        body: "Handa na ang QR Branch Pass at detalye bago ka pumila.",
      },
    ],
    trust:
      "eLhui is a hackathon concept, not an official Cebuana Lhuillier product. Estimate lang ang mga numero. Ang pawn ticket ang opisyal na batayan.",
    staffLink: "Para sa staff",
    resetDemo: "Reset demo",
  },
  ceb: {
    tagline: "Pawn to Ipon. Sangla nga Walay Kadaot.",
    headline: "Lukata ang imong prenda, nga walay pagkalubong sa utang.",
    subline:
      "Hibaloi ang tinuod nga gasto, pagplano base sa kita, ug andama ang tanan sa dili pa moadto sa branch.",
    ctaStart: "Sugdi",
    ctaContinue: "Ipadayon",
    ctaBranch: "Pangita og branch",
    hint: "Mahimo nimong ilisan ang pinulongan sa Settings.",
    stepsTitle: "Unsaon paggamit",
    steps: [
      "1. Isulod ang imong prenda",
      "2. Tan-awa ang True Cost ug plano",
      "3. Dad-a ang Branch Pass sa branch",
    ],
    whyTitle: "Nganong makatabang si Lhui",
    why: [
      {
        title: "Tin-aw nga gasto",
        body: "Makita dayon ang lukat karon batok sa sigeng renew.",
      },
      {
        title: "Plano base sa kita",
        body: "May bantay aron dili mahurot ang imong adlaw-adlaw nga puhunan.",
      },
      {
        title: "Mas paspas sa branch",
        body: "Andam na ang QR Branch Pass sa dili pa ka mopila.",
      },
    ],
    trust:
      "eLhui is a hackathon concept, not an official Cebuana Lhuillier product. Estimate lang ang mga numero. Ang pawn ticket ang opisyal nga basehan.",
    staffLink: "Para sa staff",
    resetDemo: "Reset demo",
  },
  en: {
    tagline: "Pawn to Ipon. Pawn Without Harm.",
    headline: "Redeem your pawned item without falling into a debt trap.",
    subline:
      "See the true cost, build an income-safe plan, and prepare your pass before visiting a branch.",
    ctaStart: "Get Started",
    ctaContinue: "Continue",
    ctaBranch: "Find a branch",
    hint: "You can change the language anytime in Settings.",
    stepsTitle: "How it works",
    steps: [
      "1. Log your pawn ticket",
      "2. Review True Cost and plan",
      "3. Bring your Branch Pass",
    ],
    whyTitle: "Why Lhui helps",
    why: [
      {
        title: "Clear costs",
        body: "Compare redeeming today against repeated renewal fees.",
      },
      {
        title: "Income-safe plans",
        body: "Built-in guards protect your daily working capital.",
      },
      {
        title: "Faster at the branch",
        body: "Arrive with a ready QR Branch Pass and pre-filled summary.",
      },
    ],
    trust:
      "eLhui is a hackathon concept, not an official Cebuana Lhuillier product. Numbers are estimates only. The official pawn ticket is the final reference.",
    staffLink: "For staff",
    resetDemo: "Reset demo",
  },
} as const;

export function LandingClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, hasSavedData, resetAllLocalDemoData } = usePreferences();
  const [showHint, setShowHint] = useState(false);

  // Preserve older deep links like /?view=truecost&card=24K-8841&pts=420&apply24k=1
  useEffect(() => {
    const viewParam = searchParams.get("view");
    const apply24k = searchParams.get("apply24k");
    if (viewParam || apply24k) {
      const qs = searchParams.toString();
      router.replace(`/app${qs ? `?${qs}` : ""}`);
    }
  }, [router, searchParams]);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem("lhui.langHintDismissed");
      if (!dismissed) setShowHint(true);
    } catch {
      // Ignore
    }
  }, []);

  const dismissHint = () => {
    setShowHint(false);
    try {
      localStorage.setItem("lhui.langHintDismissed", "1");
    } catch {
      // Ignore
    }
  };

  const c = LANDING_COPY[lang];
  const stepIcons = [ClipboardList, Calculator, QrCode];
  const whyIcons = [ShieldCheck, Wallet, Clock];

  return (
    <main className="mx-auto min-h-screen w-full max-w-[390px] bg-[#F4F6F9] px-5 pb-12 pt-5">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <LhuiLogoMark size={36} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-[#003876]">
                eLhui
              </span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                Demo
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">
              {c.tagline}
            </p>
          </div>
        </div>

        <Link
          href="/settings"
          aria-label="Open Settings"
          className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </header>

      {/* One-time dismissible Settings language hint */}
      {showHint && (
        <div className="animate-fade-up mt-4 flex items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-[#003876]">
          <Link href="/settings" className="font-medium underline">
            {c.hint}
          </Link>
          <button
            type="button"
            onClick={dismissHint}
            aria-label="Dismiss hint"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-blue-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1. Hero Section */}
      <section className="animate-fade-up mt-5 rounded-[24px] bg-white p-5 shadow-xs border border-slate-200/80">
        <h1 className="text-2xl font-bold leading-snug tracking-tight text-slate-900">
          {c.headline}
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
          {c.subline}
        </p>

        <div className="mt-5 space-y-2.5">
          <Link
            href="/app"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0B5ED7] px-5 text-base font-bold text-white shadow-sm transition hover:bg-[#003876]"
          >
            <span>{hasSavedData ? c.ctaContinue : c.ctaStart}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/branches"
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
          >
            <MapPin className="h-4 w-4 text-[#0B5ED7]" />
            <span>{c.ctaBranch}</span>
          </Link>
        </div>
      </section>

      {/* 2. 3 Steps */}
      <section className="animate-fade-up mt-5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
          {c.stepsTitle}
        </h2>
        <div className="mt-2.5 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          {c.steps.map((step, idx) => {
            const Icon = stepIcons[idx];
            return (
              <div key={step} className="flex items-center gap-3.5 px-4 py-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0B5ED7]">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">{step}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Why It Matters */}
      <section className="animate-fade-up mt-5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
          {c.whyTitle}
        </h2>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5">
          {c.why.map((item, idx) => {
            const Icon = whyIcons[idx];
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#003876]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {item.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Trust Note */}
      <section className="mt-5 rounded-2xl border border-slate-200 bg-slate-100/90 px-4 py-3 text-center">
        <p className="text-xs font-medium text-slate-700">{c.trust}</p>
      </section>

      {/* 5. Footer */}
      <footer className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs">
        <Link
          href="/settings"
          className="min-h-[44px] inline-flex items-center font-semibold text-slate-700 hover:text-[#0B5ED7]"
        >
          Settings
        </Link>
        {hasSavedData && (
          <button
            type="button"
            onClick={resetAllLocalDemoData}
            className="min-h-[44px] inline-flex items-center font-medium text-red-600 hover:underline"
          >
            {c.resetDemo}
          </button>
        )}
        <Link
          href="/branch"
          className="min-h-[44px] inline-flex items-center text-slate-400 hover:text-slate-600"
        >
          {c.staffLink}
        </Link>
      </footer>
    </main>
  );
}
